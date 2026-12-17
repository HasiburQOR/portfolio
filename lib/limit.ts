// In-memory limits. Enough for one container; use Redis if you run several.
const PER_MINUTE = 8
const PER_DAY = 60
const DAY = 86_400_000
const seen = new Map<string, number[]>()
let day = 0
let modelCalls = 0

export function allowVisitor(ip: string, now = Date.now()): boolean {
  if (seen.size > 5000) for (const [k, t] of seen) if (now - t[t.length - 1] > DAY) seen.delete(k)
  const times = (seen.get(ip) ?? []).filter((t) => now - t < DAY)
  if (times.length >= PER_DAY || times.filter((t) => now - t < 60_000).length >= PER_MINUTE) return false
  times.push(now)
  seen.set(ip, times)
  return true
}

/** Site-wide cap on paid model calls. Past it, the bot quotes facts instead. */
export function allowModelCall(limit: number, now = Date.now()): boolean {
  const today = Math.floor(now / DAY)
  if (today !== day) {
    day = today
    modelCalls = 0
  }
  if (modelCalls >= limit) return false
  modelCalls++
  return true
}

export function visitorIp(headers: Headers): string {
  if (process.env.BEHIND_CLOUDFLARE === '1') return headers.get('cf-connecting-ip') ?? 'unknown'
  // The last entry is the one our own proxy added; earlier ones can be forged.
  return headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local'
}
