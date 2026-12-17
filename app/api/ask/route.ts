import { answer } from '@/lib/answer'
import type { Turn } from '@/lib/events'
import { allowVisitor, visitorIp } from '@/lib/limit'

function readBody(body: unknown): { question: string; history: Turn[] } | null {
  if (!body || typeof body !== 'object') return null
  const { question, history } = body as Record<string, unknown>
  if (typeof question !== 'string' || !question.trim() || question.length > 500) return null
  const turns = (Array.isArray(history) ? history : [])
    .filter((t): t is Turn => (t?.role === 'user' || t?.role === 'assistant') && typeof t.content === 'string' && t.content.trim() !== '')
    .slice(-6)
    .map((t) => ({ role: t.role, content: t.content.slice(0, 1200) }))
  // Some providers insist that a conversation opens with the visitor.
  while (turns[0]?.role === 'assistant') turns.shift()
  return { question: question.trim(), history: turns }
}

export async function POST(req: Request) {
  if (!allowVisitor(visitorIp(req.headers)))
    return Response.json({ error: "You've asked a lot of questions. Wait a minute, then try again." }, { status: 429 })
  const body = readBody(await req.json().catch(() => null))
  if (!body) return Response.json({ error: 'Ask a question of up to 500 characters.' }, { status: 400 })

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of answer(body.question, body.history, req.signal)) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
        controller.close()
      } catch (err) {
        if (req.signal.aborted) return
        console.error('ask failed:', err)
        controller.error(err)
      }
    },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  })
}
