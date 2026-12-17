import { connection } from 'next/server'
import { db } from '@/lib/db'

/** For Docker: the server is up and can read its database. */
export async function GET() {
  await connection() // never answer from the build
  try {
    db().prepare('SELECT 1 FROM projects LIMIT 1').get()
    return Response.json({ ok: true })
  } catch (err) {
    console.error('health check failed:', err)
    return Response.json({ ok: false }, { status: 503 })
  }
}
