import { createHash } from 'node:crypto'
import { db, getSettings, listEntries, listProjects, listProviders, version } from './db'
import { buildChunks, type Chunk } from './knowledge'
import { embed } from './llm'

const STOP = new Set(
  'a an and any are as at be been build built but by can could did do does for from get give had has have he hes her him his how i if in is it its know let like me more my of on or our please she show so some tell than that the their them then there these they this those to up us use used using uses was we were what whats when where which who why will with would you your hasibur hasib rahman md about ever explain describe thing something'.split(' '),
)
// Words visitors use, mapped to the words the knowledge base uses.
const SYNONYMS: Record<string, string[]> = {
  golang: ['go'], postgre: ['postgresql'], nextjs: ['next'], js: ['javascript'], ts: ['typescript'],
  job: ['experience', 'work'], career: ['experience', 'work'], company: ['experience', 'binomar'], worked: ['experience', 'work'],
  hobbie: ['hobby'], fun: ['hobby'], game: ['gaming'], film: ['movie'], speak: ['language'],
  hire: ['contact', 'email'], reach: ['contact', 'email'], mail: ['email'], phone: ['contact'],
  stack: ['skill', 'tech'], technology: ['skill', 'tech'], repo: ['github'], repository: ['github', 'repo'], opensource: ['github'],
  llm: ['ai'], deploy: ['ci', 'cd', 'dokploy'], deployment: ['deploy', 'ci', 'cd', 'dokploy'], process: ['workflow'],
  scam: ['spam'], devop: ['server', 'docker', 'linux'], ml: ['machine', 'learning'],
}

const stem = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
// Any script counts as a word, so Bangla notes and questions are searchable too.
export const tokens = (s: string) =>
  (s.toLowerCase().replace(/\b(next|three)\.js/g, '$1').match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((w) => !STOP.has(w)).map(stem)

export type Hit = { chunk: Chunk; score: number }

/** BM25 keyword ranking, with a boost when a query word is in the title. */
export function createSearch(chunks: Chunk[]) {
  const docs = chunks.map((chunk) => {
    const words = tokens(`${chunk.title} ${chunk.text}`)
    const tf = new Map<string, number>()
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1)
    return { chunk, tf, len: words.length, title: new Set(tokens(chunk.title)) }
  })
  const avg = docs.reduce((n, d) => n + d.len, 0) / docs.length || 1
  const df = new Map<string, number>()
  for (const d of docs) for (const w of d.tf.keys()) df.set(w, (df.get(w) ?? 0) + 1)

  return (query: string): Hit[] => {
    const words = tokens(query)
    // "Who is he?" has no searchable words left, so it means the overview.
    const about = chunks.find((c) => c.id === 'about')
    if (!words.length) return about && /\p{L}/u.test(query) ? [{ chunk: about, score: 1 }] : []
    // "What are the best projects?" means the lists. The key projects come first.
    if (words.includes('project') && words.every((w) => ['project', 'best', 'top', 'main', 'key', 'most', 'important', 'biggest', 'featured'].includes(w))) return chunks.filter((c) => c.id.startsWith('list-')).map((chunk) => ({ chunk, score: 1 }))
    const specific = words.some((w) => !['project', 'work', 'github'].includes(w))
    const terms = new Map<string, number>()
    for (const w of words) {
      // Nearly every question says "project", so a more specific word should decide.
      terms.set(w, w === 'project' && specific ? 0.15 : 1)
      for (const s of SYNONYMS[w] ?? []) if (!terms.has(s)) terms.set(s, 0.7)
    }
    return docs
      .map(({ chunk, tf, len, title }) => {
        let score = 0
        for (const [w, weight] of terms) {
          const f = tf.get(w)
          if (!f) continue
          const n = df.get(w)!
          const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5))
          score += weight * idf * ((f * 2.2) / (f + 1.2 * (0.25 + (0.75 * len) / avg))) * (title.has(w) ? 1.8 : 1)
        }
        return { chunk, score: chunk.raw ? score * 0.7 : score }
      })
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score)
  }
}

let index: { version: number; chunks: Chunk[]; search: (q: string) => Hit[] } | undefined
/** The current search index, rebuilt whenever something is edited in the admin panel. */
export function getIndex() {
  if (index?.version !== version()) {
    const chunks = buildChunks(listProjects(), listEntries())
    index = { version: version(), chunks, search: createSearch(chunks) }
  }
  return index!
}

/** Embeds only what is new or changed; the rest comes from the database. */
async function chunkVectors(chunks: Chunk[], make: (input: string[]) => Promise<Float32Array[]>, model: string) {
  const find = db().prepare('SELECT data FROM vectors WHERE hash = ?')
  const save = db().prepare('INSERT OR REPLACE INTO vectors VALUES (?, ?)')
  const items = chunks.map((c) => {
    const text = `${c.title}\n${c.text}`
    const hash = createHash('sha256').update(`${model}\n${text}`).digest('hex')
    const row = find.get(hash) as { data: Uint8Array } | undefined
    return { text, hash, vector: (row && new Float32Array(Uint8Array.from(row.data).buffer)) as Float32Array | undefined }
  })
  const missing = items.filter((i) => !i.vector)
  for (let at = 0; at < missing.length; at += 64) {
    const batch = missing.slice(at, at + 64)
    const made = await make(batch.map((b) => b.text))
    batch.forEach((b, i) => {
      b.vector = made[i]
      save.run(b.hash, new Uint8Array(made[i].buffer))
    })
  }
  return items.map((i) => i.vector!)
}

/** Keyword search, merged with search by meaning when an embedding model is set. */
export async function retrieve(query: string, k = 7, semantic = true): Promise<Hit[]> {
  const { chunks, search } = getIndex()
  const keyword = search(query)
  const { embedProvider, embedModel } = getSettings()
  const provider = semantic && embedModel ? listProviders().find((p) => p.id === embedProvider && p.enabled) : undefined
  if (!provider) return keyword.slice(0, k)
  try {
    const make = (input: string[]) => embed(provider, embedModel, input)
    const [all, [q]] = await Promise.all([chunkVectors(chunks, make, `${provider.baseUrl} ${embedModel}`), make([query])])
    const meaning = all
      .map((v, i) => ({ chunk: chunks[i], score: v.reduce((n, x, j) => n + x * q[j], 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20)
    // Reciprocal rank fusion: rewards chunks that both searches rank highly.
    const fused = new Map<Chunk, number>()
    for (const ranking of [keyword.slice(0, 20), meaning])
      ranking.forEach((h, i) => fused.set(h.chunk, (fused.get(h.chunk) ?? 0) + 1 / (60 + i)))
    return [...fused].map(([chunk, score]) => ({ chunk, score })).sort((a, b) => b.score - a.score).slice(0, k)
  } catch (err) {
    console.error('semantic search failed, using keywords:', err)
    return keyword.slice(0, k)
  }
}
