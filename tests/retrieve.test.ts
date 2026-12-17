import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { HIDDEN_REPOS } from '../content/projects'
import { answer } from '../lib/answer'
import { loginBlocked, noteFailure, passwordMatches } from '../lib/auth'
import { deleteProject, getSettings, listEntries, listProjects, listProviders, move, saveEntry, saveProject, saveProvider, saveSettings } from '../lib/db'
import type { AskEvent } from '../lib/events'
import { allowModelCall, allowVisitor } from '../lib/limit'
import { getIndex, retrieve } from '../lib/retrieve'

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'portfolio-test-'))

const find = (q: string) => getIndex().search(q).filter((h) => !h.chunk.raw).map((h) => h.chunk.id)
const ask = async (q: string) => {
  const events: AskEvent[] = []
  for await (const e of answer(q, [], new AbortController().signal)) events.push(e)
  const first = events.find((e) => e.type === 'sources')
  return { mode: first?.type === 'sources' ? first.mode : '', text: events.map((e) => (e.type === 'text' ? e.text : '')).join('') }
}

const cases: [string, string][] = [
  ['who is he?', 'about'],
  ['What does Hasibur do?', 'about'],
  ['Show me the work projects', 'list-work'],
  ['Tell me about the AI chatbot', 'p-omnichannel-chatbot'],
  ['How can I contact Hasibur?', 'contact'],
  ['which projects use Go?', 'tech-Go'],
  ['what golang projects are there', 'tech-Go'],
  ['has he built RAG?', 'p-omnichannel-chatbot'],
  ['how does the discord bot detect spam?', 'p-discord-spam-bot'],
  ['tell me about the textile erp', 'p-textile-erp'],
  ['what is his work experience', 'experience'],
  ['how can I hire him', 'contact'],
  ['what are his hobbies', 'hobbies'],
  ['does he play games', 'hobbies'],
  ['what does he do for fun', 'hobbies'],
  ['what languages does he speak', 'languages'],
  ['show me his github repos', 'list-github'],
  ['what is his tech stack', 'skills'],
  ['how does he deploy apps', 'pipeline'],
  ['tell me about omnichat-bot', 'p-omnichat-bot'],
  ['how does the buyer wallet work', 'how-textile-erp'],
  ['does the website harvester respect robots.txt', 'p-contact-harvester'],
  ['what are his projects', 'list-key'],
  ['what are his best projects', 'list-key'],
  ['tell me about the office server', 'p-office-server'],
  ['most important projects', 'list-key'],
  ['what projects use Flask', 'p-employee-qr-cards'],
]
for (const [q, id] of cases) test(`"${q}" finds ${id}`, () => assert.equal(find(q)[0], id, `got ${find(q).slice(0, 4)}`))

test('unknown topics find nothing', () => assert.deepEqual(find('zzyzx quokka'), []))
test('phone numbers and hidden repos never enter the knowledge base', () => {
  const all = JSON.stringify(getIndex().chunks)
  assert.doesNotMatch(all, /\+?880[\s-]?\d{4}/)
  for (const r of HIDDEN_REPOS) assert.ok(!all.includes(r))
  assert.doesNotMatch(all, /synthid/i)
})

test('edits reach the assistant at once', () => {
  const p = listProjects().find((x) => x.slug === 'hr-crm')!
  saveProject({ ...p, summary: 'Handles zeppelin rosters.' })
  assert.equal(find('zeppelin')[0], 'p-hr-crm')
  saveProject({ ...p, hidden: true })
  assert.ok(!find('HR CRM').includes('p-hr-crm'))
  saveProject(p)
  saveEntry({ id: 'n1', title: 'বাংলা', body: 'হাসিবুর একজন ডেভেলপার', project: null, target: 'about', raw: false, enabled: true })
  assert.equal(find('ডেভেলপার')[0], 'n1')
})
test('deleting a project deletes its notes', () => {
  assert.ok(listEntries().some((e) => e.project === 'discord-spam-bot'))
  deleteProject('discord-spam-bot')
  assert.ok(!listEntries().some((e) => e.project === 'discord-spam-bot'))
  assert.ok(!listProjects(true).some((p) => p.slug === 'discord-spam-bot'))
})
test('projects can be reordered', () => {
  const [a, b] = listProjects()
  move('projects', b.slug, -1)
  assert.deepEqual(listProjects().slice(0, 2).map((p) => p.slug), [b.slug, a.slug])
})

// A stand-in for the AI providers.
const seen: string[] = []
const server = createServer(async (req, res) => {
  let raw = ''
  for await (const c of req) raw += c
  const body = JSON.parse(raw || '{}')
  seen.push(`${req.url} ${body.model} ${req.headers['x-api-key'] ?? req.headers.authorization}`)
  if (req.url?.endsWith('/embeddings')) {
    const vec = (t: string) => [/nextcloud|private drive/i.test(t) ? 1 : 0, 0.1]
    return res.end(JSON.stringify({ data: body.input.map((t: string, index: number) => ({ index, embedding: vec(t) })) }))
  }
  if (body.model === 'broken') return void res.writeHead(401).end(JSON.stringify({ error: { message: 'Bad key' } }))
  res.setHeader('content-type', 'text/event-stream')
  if (req.url?.includes('/v1/messages')) {
    const send = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
    send('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } })
    if (body.model !== 'refuses') {
      send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
      send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Hello from Claude [1]' } })
      send('content_block_stop', { index: 0 })
    }
    send('message_delta', { delta: { stop_reason: body.model === 'refuses' ? 'refusal' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 3 } })
    send('message_stop', {})
    return res.end()
  }
  for (const t of ['Hello ', 'from OpenAI [1]']) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`)
  res.end('data: [DONE]\n\n')
})
let url = ''
before(async () => {
  await new Promise<void>((r) => server.listen(0, r))
  url = `http://localhost:${(server.address() as AddressInfo).port}`
})
after(() => server.close())
const provider = { key: 'sk-secret-1234', enabled: true }

test('without a provider the assistant quotes', async () => assert.equal((await ask('tell me about the textile erp')).mode, 'quote'))
test('a failing provider falls through to the next', async () => {
  saveProvider({ ...provider, id: 'a', name: 'Broken', kind: 'openai', baseUrl: url, model: 'broken' })
  assert.equal((await ask('textile erp')).mode, 'quote')
  saveProvider({ ...provider, id: 'r', name: 'Refuses', kind: 'anthropic', baseUrl: url, model: 'refuses' })
  saveProvider({ ...provider, id: 'b', name: 'Claude', kind: 'anthropic', baseUrl: url, model: 'good' })
  assert.deepEqual(await ask('textile erp'), { mode: 'model', text: 'Hello from Claude [1]' })
  assert.match(listProviders()[0].error!, /Bad key/)
  saveProvider({ ...provider, id: 'a', name: 'Fixed', kind: 'openai', baseUrl: url, model: 'gpt' })
  assert.deepEqual(await ask('textile erp'), { mode: 'model', text: 'Hello from OpenAI [1]' })
})
test('API keys are encrypted on disk', () => {
  const dir = process.env.DATA_DIR!
  for (const f of ['portfolio.db', 'portfolio.db-wal']) assert.ok(!readFileSync(join(dir, f)).includes('sk-secret-1234'))
  assert.equal(listProviders()[0].key, 'sk-secret-1234')
})
test('search by meaning finds facts that share no words, and reuses vectors', async () => {
  saveSettings({ ...getSettings(), embedProvider: 'a', embedModel: 'e' })
  assert.ok((await retrieve('private drive')).some((h) => h.chunk.id === 'server'))
  const before = seen.length
  await retrieve('private drive')
  assert.equal(seen.length - before, 1)
})

test('visitors, model calls and logins are limited', () => {
  assert.equal(Array.from({ length: 10 }, () => allowVisitor('1.2.3.4', 1e12)).filter(Boolean).length, 8)
  assert.ok(allowVisitor('1.2.3.4', 1e12 + 61_000))
  assert.equal(allowModelCall(0), false)
  for (let i = 0; i < 5; i++) { assert.ok(!loginBlocked('9.9.9.9', 1e12)); noteFailure('9.9.9.9', 1e12) }
  assert.ok(loginBlocked('9.9.9.9', 1e12))
  assert.ok(!loginBlocked('8.8.8.8', 1e12))
  assert.ok(!loginBlocked('9.9.9.9', 1e12 + 16 * 60_000))
})
test('a short or missing admin password keeps the panel closed', () => {
  delete process.env.ADMIN_PASSWORD
  assert.ok(!passwordMatches(''))
  process.env.ADMIN_PASSWORD = 'short'
  assert.ok(!passwordMatches('short'))
  process.env.ADMIN_PASSWORD = 'long-enough-value'
  assert.ok(passwordMatches('long-enough-value') && !passwordMatches('long-enough-valuE'))
})
