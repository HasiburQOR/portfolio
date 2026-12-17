import { randomUUID } from 'node:crypto'
import { repos } from '@/content/projects'
import { adminReady, endSession, loginBlocked, noteFailure, passwordMatches, signedIn, startSession } from '@/lib/auth'
import {
  deleteEntry, deleteProject, deleteProvider, getSettings, listEntries, listProjects, listProviders, move, noteProviderError,
  saveEntry, saveProject, saveProvider, saveSettings, transaction, type Provider,
} from '@/lib/db'
import type { Entry } from '@/lib/knowledge'
import { visitorIp } from '@/lib/limit'
import { explain, listModels, streamChat } from '@/lib/llm'
import { getIndex, retrieve } from '@/lib/retrieve'

/** A problem the person at the keyboard can fix. */
class Invalid extends Error {}
type Body = Record<string, unknown>

function text(b: Body, key: string, label: string, max: number, required = false): string {
  const v = b[key] ?? ''
  if (typeof v !== 'string') throw new Invalid(`${label} must be text.`)
  if (required && !v.trim()) throw new Invalid(`${label} is required.`)
  if (v.length > max) throw new Invalid(`${label} is too long. The limit is ${max.toLocaleString('en')} characters.`)
  return v.trim()
}
function lines(b: Body, key: string, label: string): string[] {
  const v = b[key]
  if (!Array.isArray(v) || v.length > 60 || v.some((x) => typeof x !== 'string' || x.length > 400)) throw new Invalid(`${label} has too many items, or one is too long.`)
  return [...new Set(v.map((x: string) => x.trim()).filter(Boolean))]
}
function link(value: string, label: string): string {
  if (!value) return ''
  if (!URL.canParse(value) || !/^https?:$/.test(new URL(value).protocol)) throw new Invalid(`${label} must start with https:// or http://`)
  return value.replace(/\/+$/, '')
}

const publicProvider = ({ key, ...p }: ReturnType<typeof listProviders>[number]) => ({ ...p, keyHint: key ? key.slice(-4) : '' })

const state = () => ({
  projects: listProjects(true),
  entries: listEntries(),
  providers: listProviders().map(publicProvider),
  settings: getSettings(),
  repos: repos.map((r) => r.name),
  facts: getIndex().chunks.length,
})

/** Reads a provider form. A blank key keeps the saved one, but only for the same address. */
function readProvider(b: Body): Provider {
  const old = listProviders().find((p) => p.id === b.id)
  const baseUrl = link(text(b, 'baseUrl', 'API address', 300, true), 'API address')
  const key = text(b, 'key', 'API key', 500)
  // Otherwise a changed address could be used to read out a saved key.
  if (!key && old?.key && old.baseUrl !== baseUrl) throw new Invalid('You changed the API address, so enter the API key again.')
  return {
    id: old?.id ?? randomUUID(), name: text(b, 'name', 'Name', 60, true), kind: b.kind === 'anthropic' ? 'anthropic' : 'openai',
    baseUrl, model: text(b, 'model', 'Model', 200), key: key || old?.key || '', enabled: b.enabled !== false,
  }
}

const actions: Record<string, (b: Body) => unknown> = {
  'save-project'(b) {
    const name = text(b, 'name', 'Name', 80, true)
    const existing = listProjects(true)
    let slug = text(b, 'slug', 'Address', 80)
    if (!existing.some((p) => p.slug === slug)) {
      const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project'
      slug = base
      for (let i = 2; existing.some((p) => p.slug === slug); i++) slug = `${base}-${i}`
    }
    saveProject({
      slug, name, kind: text(b, 'kind', 'Type', 40) || 'Project', summary: text(b, 'summary', 'Summary', 400, true),
      features: lines(b, 'features', 'What it does'), stack: lines(b, 'stack', 'Built with'),
      repo: text(b, 'repo', 'GitHub repo', 100) || undefined, live: link(text(b, 'live', 'Live link', 300), 'Live link') || undefined,
      note: text(b, 'note', 'Note', 600) || undefined, hidden: b.hidden === true,
      featured: b.featured === true || undefined, facts: lines(b, 'facts', 'Key facts'),
    })
    return { id: slug }
  },
  'delete-project': (b) => deleteProject(text(b, 'id', 'Project', 80, true)),
  'save-entry'(b) {
    const old = listEntries().find((e) => e.id === b.id)
    const project = text(b, 'project', 'Project', 80) || null
    if (project && !listProjects(true).some((p) => p.slug === project)) throw new Invalid('That project no longer exists.')
    const entry: Entry = {
      id: old?.id ?? randomUUID(), title: text(b, 'title', 'Title', 160, true), body: text(b, 'body', 'Text', 200_000, true),
      project, target: old?.target ?? 'about', raw: b.raw === true, enabled: b.enabled !== false,
    }
    saveEntry(entry)
    return { id: entry.id }
  },
  'import-entries'(b) {
    const files = b.files
    if (!Array.isArray(files) || !files.length || files.length > 100) throw new Invalid('Choose between 1 and 100 files.')
    const project = text(b, 'project', 'Project', 80) || null
    const entries = files.map((f: Body): Entry => ({
      id: randomUUID(), title: text(f, 'title', 'File name', 160, true), body: text(f, 'body', `"${f.title}"`, 200_000, true),
      project, target: 'about', raw: true, enabled: true,
    }))
    transaction(() => entries.forEach(saveEntry))
  },
  'delete-entry': (b) => deleteEntry(text(b, 'id', 'Entry', 200, true)),
  'save-provider'(b) {
    const provider = readProvider(b)
    if (!provider.model) throw new Invalid('Model is required. Use "Load models" to see the choices.')
    saveProvider(provider)
    return { id: provider.id }
  },
  'delete-provider': (b) => deleteProvider(text(b, 'id', 'Provider', 60, true)),
  move(b) {
    if (b.table !== 'projects' && b.table !== 'providers') throw new Invalid('Nothing to move.')
    move(b.table, text(b, 'id', 'Item', 80, true), b.step === -1 ? -1 : 1)
  },
  'save-settings'(b) {
    const dailyLimit = Number(b.dailyLimit)
    if (!Number.isInteger(dailyLimit) || dailyLimit < 0 || dailyLimit > 100_000) throw new Invalid('Daily limit must be a whole number from 0 to 100,000.')
    const embedProvider = text(b, 'embedProvider', 'Provider', 60)
    const embedModel = text(b, 'embedModel', 'Embedding model', 200)
    if (embedProvider && !embedModel) throw new Invalid('Enter an embedding model, or turn search by meaning off.')
    if (listProviders().find((p) => p.id === embedProvider)?.kind === 'anthropic') throw new Invalid('Claude has no embedding models. Choose a different provider for search by meaning.')
    saveSettings({ instructions: text(b, 'instructions', 'Extra instructions', 3000), dailyLimit, embedProvider, embedModel })
  },
}

/** These report a result instead of changing content. */
const queries: Record<string, (b: Body) => Promise<unknown>> = {
  async models(b) {
    return { models: await listModels(readProvider({ ...b, name: b.name || 'New provider' })) }
  },
  async test(b) {
    const provider = listProviders().find((p) => p.id === b.id)
    if (!provider) throw new Invalid('Save the provider first.')
    if (provider.locked) throw new Invalid("The saved key can't be read any more. Enter it again.")
    const started = Date.now()
    let reply = ''
    try {
      for await (const t of streamChat(provider, 'You are a connection test.', [{ role: 'user', content: 'Reply with one short friendly sentence.' }], AbortSignal.timeout(40_000))) reply += t
      if (!reply) throw new Error('The model sent an empty answer.')
      noteProviderError(provider.id, null)
    } catch (err) {
      noteProviderError(provider.id, explain(err))
      throw err
    }
    return { reply: reply.slice(0, 300), ms: Date.now() - started }
  },
  async search(b) {
    const hits = await retrieve(text(b, 'question', 'Question', 500, true))
    return { hits: hits.map((h) => ({ id: h.chunk.id, title: h.chunk.title, text: h.chunk.text.slice(0, 280) })) }
  },
}

const no = (error: string, status: number) => Response.json({ error }, { status })

export async function GET(_req: Request, { params }: { params: Promise<{ action: string }> }) {
  if ((await params).action !== 'state') return no('Not found.', 404)
  if (!adminReady()) return no('setup', 503)
  if (!(await signedIn())) return no('Sign in first.', 401)
  return Response.json(state(), { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  // Other sites can't send JSON here without the browser asking first, which blocks forged requests.
  if (!req.headers.get('content-type')?.startsWith('application/json')) return no('Send JSON.', 415)
  const body = (await req.json().catch(() => null)) as Body | null
  if (!body || typeof body !== 'object') return no('Send JSON.', 400)

  if (action === 'login') {
    if (!adminReady()) return no('setup', 503)
    const ip = visitorIp(req.headers)
    if (loginBlocked(ip)) return no('Too many wrong passwords. Wait 15 minutes, then try again.', 429)
    if (typeof body.password !== 'string' || !passwordMatches(body.password)) {
      noteFailure(ip)
      return no("That password isn't right.", 401)
    }
    await startSession(req.headers.get('x-forwarded-proto') === 'https' || new URL(req.url).protocol === 'https:')
    return Response.json(state())
  }
  if (!(await signedIn())) return no('Your session ended. Sign in again.', 401)
  if (action === 'logout') {
    await endSession()
    return Response.json({})
  }
  try {
    if (Object.hasOwn(queries, action)) return Response.json(await queries[action](body))
    if (Object.hasOwn(actions, action)) {
      const result = actions[action](body)
      return Response.json({ ...state(), result })
    }
    return no('Not found.', 404)
  } catch (err) {
    if (err instanceof Invalid) return no(err.message, 400)
    console.error(`admin ${action} failed:`, err)
    return no(Object.hasOwn(queries, action) ? `That didn't work. ${explain(err)}` : "That didn't save. Try again.", 502)
  }
}
