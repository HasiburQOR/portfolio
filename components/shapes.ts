/** Dot clouds for the live core: 240 points each, about one unit from the centre, with y pointing down. */
export type Point = [number, number, number]
type Cloud = { points: Point[]; /** Flat pictures sway instead of turning, so they stay readable. */ flat?: boolean }
export const N = 240
const TAU = Math.PI * 2

function ball(n: number, size = 1, [cx, cy, cz]: Point = [0, 0, 0]): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n
    const r = Math.sqrt(1 - y * y)
    const a = i * Math.PI * (3 - Math.sqrt(5))
    return [cx + Math.cos(a) * r * size, cy + y * size, cz + Math.sin(a) * r * size]
  })
}
/** Spreads n points evenly along lines. */
function trace(n: number, lines: Point[][]): Point[] {
  const parts = lines.flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const))
  const length = parts.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]))
  const total = length.reduce((x, y) => x + y, 0)
  return Array.from({ length: n }, (_, i) => {
    let at = ((i + 0.5) / n) * total
    let k = 0
    while (k < parts.length - 1 && at > length[k]) at -= length[k++]
    const t = at / length[k]
    const [a, b] = parts[k]
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  })
}
const arc = (x: number, y: number, r: number, from: number, to: number): Point[] =>
  Array.from({ length: 33 }, (_, i) => { const a = from + ((to - from) * i) / 32; return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0] })
/** Gives a drawing some depth by drawing it twice. */
const solid = (points: (n: number) => Point[]): Point[] => [-0.06, 0.06].flatMap((z) => points(N / 2).map(([x, y]): Point => [x, y, z]))
const box = (y: number, h: number): Point[][] => {
  const [w, d] = [0.75, 0.5]
  const corners: Point[] = [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w, 0, -d]]
  return [...[y, y + h].map((at) => corners.map(([a, , c]): Point => [a, at, c])), ...corners.slice(0, 4).map(([a, , c]): Point[] => [[a, y, c], [a, y + h, c]])]
}

const CLOUDS = {
  globe: { points: ball(N) },
  // One brain, four channels
  hub: { flat: true, points: [...ball(72, 0.36), ...[[0.78, 0.66], [-0.78, 0.66], [0.78, -0.66], [-0.78, -0.66]].flatMap(([x, y]) => [...ball(32, 0.24, [x, y, 0]), ...trace(10, [[[x * 0.36, y * 0.36, 0], [x * 0.76, y * 0.76, 0]]])])] },
  chat: { flat: true, points: solid((n) => [...trace(n - 24, [[...arc(0, -0.1, 0.85, 2.2, 2.2 + TAU - 0.55), [-0.8, 0.95, 0], arc(0, -0.1, 0.85, 2.2, 2.3)[0]]]), ...[-0.35, 0, 0.35].flatMap((x) => ball(8, 0.08, [x, -0.1, 0]))]) },
  mail: { flat: true, points: solid((n) => trace(n, [[[-1, -0.65, 0], [1, -0.65, 0], [1, 0.65, 0], [-1, 0.65, 0], [-1, -0.65, 0], [0, 0.15, 0], [1, -0.65, 0]]])) },
  lens: { flat: true, points: solid((n) => trace(n, [arc(-0.2, -0.2, 0.65, 0, TAU), arc(-0.2, -0.2, 0.55, 0, TAU), [[0.27, 0.27, 0], [0.9, 0.9, 0]], [[0.34, 0.2, 0], [0.97, 0.83, 0]]])) },
  // A length of woven cloth
  cloth: { points: Array.from({ length: N }, (_, i): Point => { const [x, z] = [(i % 20) / 9.5 - 1, Math.floor(i / 20) / 5.5 - 1]; return [x, Math.sin(x * 4 + z * 1.5) * 0.22, z * 0.75] }) },
  signal: { flat: true, points: solid((n) => [...ball(14, 0.1, [0, 0.65, 0]), ...trace(n - 14, [0.45, 0.85, 1.25].map((r) => arc(0, 0.65, r, -Math.PI * 0.78, -Math.PI * 0.22)))]) },
  rack: { points: trace(N, [-0.85, -0.25, 0.35].flatMap((y) => box(y, 0.45))) },
} satisfies Record<string, Cloud>
export type Shape = keyof typeof CLOUDS
export const cloud = (shape: Shape): Cloud => CLOUDS[shape]

/** Projects without a picture of their own use the globe. */
const SHAPES: Record<string, Shape> = {
  'omnichannel-chatbot': 'hub', 'whatsapp-auto-reply': 'chat', 'textile-erp': 'cloth', 'surfing-online-isp': 'signal',
  'cold-email-platform': 'mail', 'email-finder': 'lens', 'office-server': 'rack',
}
export const shapeOf = (slug: string): Shape => SHAPES[slug] ?? 'globe'
