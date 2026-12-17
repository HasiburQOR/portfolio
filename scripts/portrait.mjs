// Makes the web portrait and its dithered Gruvbox version from content/portrait.webp.
import sharp from 'sharp'

const src = sharp('content/portrait.webp')
const { width: W, height: H } = await src.metadata()
const crop = { left: Math.round(W * 0.14), top: 0, width: Math.round(W * 0.72), height: Math.round(W * 0.9) }
await src.clone().extract(crop).resize(480, 600).webp({ quality: 82 }).toFile('public/hasibur.webp')

const w = 144, h = 180
const img = await src.clone().extract(crop).resize(w, h).removeAlpha().raw().toBuffer()
const lum = (i) => (0.299 * img[i * 3] + 0.587 * img[i * 3 + 1] + 0.114 * img[i * 3 + 2]) / 255

// Flood-fill the white backdrop from the top and sides so it becomes transparent.
const bg = new Uint8Array(w * h)
const queue = []
for (let x = 0; x < w; x++) queue.push(x)
for (let y = 0; y < h; y++) queue.push(y * w, y * w + w - 1)
while (queue.length) {
  const i = queue.pop()
  if (bg[i] || lum(i) < 0.9) continue
  bg[i] = 1
  const x = i % w
  if (x) queue.push(i - 1)
  if (x < w - 1) queue.push(i + 1)
  if (i >= w) queue.push(i - w)
  if (i < w * (h - 1)) queue.push(i + w)
}
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const tones = [[29, 32, 33], [102, 73, 32], [215, 153, 33], [251, 241, 199]]
const out = Buffer.alloc(w * h * 4)
for (let i = 0; i < w * h; i++) {
  if (bg[i]) continue
  const x = i % w, y = (i / w) | 0
  const v = Math.pow(lum(i), 0.82) * 3 + (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16 - 0.5
  out.set([...tones[Math.max(0, Math.min(3, Math.round(v)))], 255], i * 4)
}
await sharp(out, { raw: { width: w, height: h, channels: 4 } })
  .png({ palette: true }).toFile('public/hasibur-dither.png')
