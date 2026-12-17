import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { projects as seedProjects, type Project } from '@/content/projects'
import { seedEntries, type Entry } from './knowledge'

export type StoredProject = Project & { hidden: boolean }
export type ProviderKind = 'openai' | 'anthropic'
export type Provider = { id: string; name: string; kind: ProviderKind; baseUrl: string; model: string; key: string; enabled: boolean }
export type Settings = { instructions: string; dailyLimit: number; embedProvider: string; embedModel: string }
type Row = Record<string, string | number | null>

const dir = () => process.env.DATA_DIR || join(/* turbopackIgnore: true */ process.cwd(), 'data')
// Survives hot reloads, and is shared by every route in the process.
const shared = globalThis as unknown as { portfolio?: { db: DatabaseSync; version: number } }

function open() {
  if (shared.portfolio) return shared.portfolio
  mkdirSync(dir(), { recursive: true })
  const db = new DatabaseSync(join(dir(), 'portfolio.db'))
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS projects (slug TEXT PRIMARY KEY, data TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS knowledge (id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, project TEXT, target TEXT NOT NULL, raw INTEGER NOT NULL, enabled INTEGER NOT NULL, position INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS providers (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, base_url TEXT NOT NULL, model TEXT NOT NULL, key TEXT NOT NULL, enabled INTEGER NOT NULL, position INTEGER NOT NULL, error TEXT);
    CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS vectors (hash TEXT PRIMARY KEY, data BLOB NOT NULL);
  `)
  shared.portfolio = { db, version: 1 }
  if (!db.prepare("SELECT 1 FROM settings WHERE name = 'seeded'").get()) {
    transaction(() => {
      for (const p of seedProjects) saveProject({ ...p, hidden: false })
      for (const e of seedEntries(seedProjects)) saveEntry(e)
      db.prepare("INSERT INTO settings VALUES ('seeded', '1')").run()
    })
  }
  return shared.portfolio
}

export const db = () => open().db
/** Goes up with every content change, so the search index knows when to rebuild. */
export const version = () => open().version
const changed = () => { open().version++ }

export function transaction<T>(fn: () => T): T {
  const d = db()
  d.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    d.exec('COMMIT')
    return result
  } catch (err) {
    d.exec('ROLLBACK')
    throw err
  }
}

// Projects

export const listProjects = (includeHidden = false): StoredProject[] =>
  (db().prepare(`SELECT data, hidden FROM projects ${includeHidden ? '' : 'WHERE hidden = 0'} ORDER BY position`).all() as Row[])
    .map((r) => ({ ...(JSON.parse(String(r.data)) as Project), hidden: Boolean(r.hidden) }))

export function saveProject({ hidden, ...p }: StoredProject) {
  db().prepare(`INSERT INTO projects VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM projects))
    ON CONFLICT(slug) DO UPDATE SET data = excluded.data, hidden = excluded.hidden`).run(p.slug, JSON.stringify(p), Number(hidden))
  changed()
}

/** Also deletes the notes attached to the project. */
export function deleteProject(slug: string) {
  transaction(() => {
    db().prepare('DELETE FROM knowledge WHERE project = ?').run(slug)
    db().prepare('DELETE FROM projects WHERE slug = ?').run(slug)
  })
  changed()
}

// Knowledge

export const listEntries = (): Entry[] =>
  (db().prepare('SELECT * FROM knowledge ORDER BY position').all() as Row[]).map((r) => ({
    id: String(r.id), title: String(r.title), body: String(r.body), project: r.project === null ? null : String(r.project),
    target: String(r.target), raw: Boolean(r.raw), enabled: Boolean(r.enabled),
  }))

export function saveEntry(e: Entry) {
  db().prepare(`INSERT INTO knowledge VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM knowledge))
    ON CONFLICT(id) DO UPDATE SET title = excluded.title, body = excluded.body, project = excluded.project, target = excluded.target, raw = excluded.raw, enabled = excluded.enabled`)
    .run(e.id, e.title, e.body, e.project, e.target, Number(e.raw), Number(e.enabled))
  changed()
}

export function deleteEntry(id: string) {
  db().prepare('DELETE FROM knowledge WHERE id = ?').run(id)
  changed()
}

// Providers. API keys are encrypted at rest and never sent to the browser.

function secret(): Buffer {
  if (process.env.APP_SECRET) return createHash('sha256').update(process.env.APP_SECRET).digest()
  const file = join(dir(), 'secret.key')
  if (!existsSync(file)) {
    writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' })
    chmodSync(file, 0o600)
  }
  return Buffer.from(readFileSync(file, 'utf8').trim(), 'hex')
}

export function encrypt(text: string): string {
  if (!text) return ''
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secret(), iv)
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}

export function decrypt(text: string): string {
  if (!text) return ''
  const raw = Buffer.from(text, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', secret(), raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
}

export const listProviders = (): (Provider & { error: string | null; locked: boolean })[] =>
  (db().prepare('SELECT * FROM providers ORDER BY position').all() as Row[]).map((r) => {
    let key = ''
    let locked = false
    // Happens when APP_SECRET or data/secret.key was changed or lost.
    try { key = decrypt(String(r.key)) } catch { locked = true }
    return {
      id: String(r.id), name: String(r.name), kind: r.kind as ProviderKind, baseUrl: String(r.base_url), model: String(r.model), key, locked,
      enabled: Boolean(r.enabled), error: r.error === null ? null : String(r.error),
    }
  })

export function saveProvider(p: Provider) {
  db().prepare(`INSERT INTO providers VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM providers), NULL)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, kind = excluded.kind, base_url = excluded.base_url, model = excluded.model, key = excluded.key, enabled = excluded.enabled, error = NULL`)
    .run(p.id, p.name, p.kind, p.baseUrl, p.model, encrypt(p.key), Number(p.enabled))
}
export const deleteProvider = (id: string) => void db().prepare('DELETE FROM providers WHERE id = ?').run(id)
export const noteProviderError = (id: string, error: string | null) => void db().prepare('UPDATE providers SET error = ? WHERE id = ?').run(error, id)

/** Swaps an item with its neighbour. */
export function move(table: 'projects' | 'providers', id: string, step: -1 | 1) {
  const key = table === 'projects' ? 'slug' : 'id'
  transaction(() => {
    const rows = db().prepare(`SELECT ${key} AS id FROM ${table} ORDER BY position`).all() as { id: string }[]
    const at = rows.findIndex((r) => r.id === id)
    const to = at + step
    if (at < 0 || to < 0 || to >= rows.length) return
    ;[rows[at], rows[to]] = [rows[to], rows[at]]
    const set = db().prepare(`UPDATE ${table} SET position = ? WHERE ${key} = ?`)
    rows.forEach((r, i) => set.run(i + 1, r.id))
  })
  changed()
}

// Settings

const DEFAULTS: Settings = { instructions: '', dailyLimit: 300, embedProvider: '', embedModel: '' }
export function getSettings(): Settings {
  const row = db().prepare("SELECT value FROM settings WHERE name = 'assistant'").get() as Row | undefined
  return row ? { ...DEFAULTS, ...JSON.parse(String(row.value)) } : DEFAULTS
}
export const saveSettings = (s: Settings) =>
  void db().prepare("INSERT INTO settings VALUES ('assistant', ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value").run(JSON.stringify(s))
