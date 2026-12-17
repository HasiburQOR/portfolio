import Anthropic from '@anthropic-ai/sdk'
import type { Provider } from './db'
import type { Turn } from './events'

// Room for models that think before they answer. The prompt keeps replies short.
const MAX_TOKENS = 4000

const anthropic = (p: Provider) => new Anthropic({ apiKey: p.key, authToken: null, baseURL: p.baseUrl, maxRetries: 1 })

const headers = (p: Provider): Record<string, string> => ({
  'Content-Type': 'application/json',
  ...(p.key ? { Authorization: `Bearer ${p.key}` } : {}),
})

/** Turns any provider failure into one readable line. */
export function explain(err: unknown): string {
  if (err instanceof Anthropic.APIConnectionError || (err instanceof TypeError && err.message === 'fetch failed')) return "Couldn't connect to that API address."
  if (err instanceof Anthropic.APIError) return `${err.status}: ${(err.error as { error?: { message?: string } } | undefined)?.error?.message ?? err.message}`.slice(0, 300)
  if (err instanceof Error && err.name === 'TimeoutError') return 'It took too long to answer.'
  return (err instanceof Error ? err.message : String(err)).slice(0, 300)
}

async function fail(res: Response): Promise<never> {
  const body = await res.text().catch(() => '')
  let message = body
  try {
    const json = JSON.parse(body)
    const error = (Array.isArray(json) ? json[0] : json)?.error
    message = error?.message ?? (typeof error === 'string' ? error : body)
  } catch {}
  throw new Error(`${res.status}: ${message.slice(0, 300) || res.statusText}`)
}

export async function* streamChat(p: Provider, system: string, messages: Turn[], signal: AbortSignal): AsyncGenerator<string> {
  if (p.kind === 'anthropic') {
    const stream = anthropic(p).messages.stream({ model: p.model, max_tokens: MAX_TOKENS, system, messages }, { signal })
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield event.delta.text
      if (event.type === 'message_delta' && event.delta.stop_reason === 'refusal') throw new Error('The model declined to answer.')
    }
    return
  }

  // OpenAI's own API replaced max_tokens; most compatible services still expect it.
  const limit = new URL(p.baseUrl).hostname === 'api.openai.com' ? 'max_completion_tokens' : 'max_tokens'
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: headers(p),
    body: JSON.stringify({ model: p.model, messages: [{ role: 'system', content: system }, ...messages], stream: true, [limit]: MAX_TOKENS }),
    signal,
  })
  if (!res.ok || !res.body) return fail(res)
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const bytes of res.body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(bytes, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()!
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : ''
      if (!data || data === '[DONE]') continue
      const json = JSON.parse(data)
      if (json.error) throw new Error(json.error.message ?? 'The provider returned an error.')
      const text = json.choices?.[0]?.delta?.content
      if (text) yield text
    }
  }
}

export async function listModels(p: Provider): Promise<string[]> {
  const signal = AbortSignal.timeout(15_000)
  if (p.kind === 'anthropic') {
    const ids: string[] = []
    for await (const m of anthropic(p).models.list({}, { signal })) ids.push(m.id)
    return ids
  }
  const res = await fetch(`${p.baseUrl}/models`, { headers: headers(p), signal })
  if (!res.ok) return fail(res)
  const { data } = (await res.json()) as { data?: { id: string }[] }
  return (data ?? []).map((m) => m.id.replace(/^models\//, '')).sort()
}

export async function embed(p: Provider, model: string, input: string[]): Promise<Float32Array[]> {
  const res = await fetch(`${p.baseUrl}/embeddings`, {
    method: 'POST', headers: headers(p), body: JSON.stringify({ model, input }), signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) return fail(res)
  const { data } = (await res.json()) as { data: { index?: number; embedding: number[] }[] }
  if (data?.length !== input.length) throw new Error('The provider returned the wrong number of embeddings.')
  return data
    .map((d, i) => ({ at: d.index ?? i, v: d.embedding }))
    .sort((a, b) => a.at - b.at)
    .map(({ v }) => {
      const length = Math.hypot(...v) || 1
      return Float32Array.from(v, (x) => x / length)
    })
}
