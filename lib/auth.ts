import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from './db'

const COOKIE = 'admin_session'
const WEEK = 7 * 86_400
const hash = (s: string) => createHash('sha256').update(s).digest()

/** The admin panel stays off until a password of at least 10 characters is set. */
export const adminReady = () => (process.env.ADMIN_PASSWORD ?? '').length >= 10

export const passwordMatches = (given: string) => adminReady() && timingSafeEqual(hash(given), hash(process.env.ADMIN_PASSWORD!))

// Five wrong tries per visitor, and fifty in total, every 15 minutes.
const WINDOW = 15 * 60_000
const failures: { ip: string; at: number }[] = []
export function loginBlocked(ip: string, now = Date.now()) {
  while (failures.length && now - failures[0].at > WINDOW) failures.shift()
  return failures.length >= 50 || failures.filter((f) => f.ip === ip).length >= 5
}
export const noteFailure = (ip: string, now = Date.now()) => void failures.push({ ip, at: now })

export async function startSession(secure: boolean) {
  const token = randomBytes(32).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  db().prepare('DELETE FROM sessions WHERE expires < ?').run(now)
  db().prepare('INSERT INTO sessions VALUES (?, ?)').run(hash(token).toString('hex'), now + WEEK)
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure, path: '/', maxAge: WEEK })
}

export async function signedIn(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token || !adminReady()) return false
  return Boolean(db().prepare('SELECT 1 FROM sessions WHERE hash = ? AND expires > ?').get(hash(token).toString('hex'), Math.floor(Date.now() / 1000)))
}

export async function endSession() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token) db().prepare('DELETE FROM sessions WHERE hash = ?').run(hash(token).toString('hex'))
  jar.delete(COOKIE)
}
