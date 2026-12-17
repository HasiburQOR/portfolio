'use client'
import { useEffect, useRef } from 'react'
import { calm } from './fx'

const LINK = 150 // how close two dots must be to connect, in px
type Dot = { x: number; y: number; vx: number; vy: number }

/** A drifting network behind the windows. Dots link up, pass messages and react to the pointer; a click sends a wave. */
export default function Backdrop({ className }: { className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    let [w, h, frame, last, count] = [0, 0, 0, performance.now(), 0]
    let dots: Dot[] = []
    let colours = ['', '']
    let messages: { a: Dot; b: Dot; t: number }[] = []
    let waves: { x: number; y: number; r: number }[] = []
    const mouse = { x: -999, y: -999 }

    const fit = () => {
      const scale = Math.min(devicePixelRatio || 1, 2)
      const [oldW, oldH] = [w, h]
      w = el.clientWidth
      h = el.clientHeight
      el.width = w * scale
      el.height = h * scale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      const want = Math.min(110, Math.round((w * h) / 13000))
      for (const d of dots) { d.x *= w / (oldW || w); d.y *= h / (oldH || h) }
      dots.length = Math.min(dots.length, want)
      while (dots.length < want) dots.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.5) * 18 })
      messages = []
    }

    const draw = (time: number) => {
      const dt = Math.max(0, Math.min(0.05, (time - last) / 1000))
      last = time
      if (count++ % 30 === 0) {
        const css = getComputedStyle(document.documentElement)
        colours = ['--accent', '--accent2'].map((n) => css.getPropertyValue(n))
      }
      ctx.clearRect(0, 0, w, h)
      waves = waves.filter((v) => (v.r += dt * 520) < 700)
      for (const d of dots) {
        let [px, py] = [0, 0]
        for (const v of waves) {
          const dist = Math.hypot(d.x - v.x, d.y - v.y) || 1
          if (Math.abs(dist - v.r) < 40) { px += ((d.x - v.x) / dist) * 160; py += ((d.y - v.y) / dist) * 160 }
        }
        d.x = (d.x + (d.vx + px) * dt + w) % w
        d.y = (d.y + (d.vy + py) * dt + h) % h
      }

      const line = (a: { x: number; y: number }, b: Dot, alpha: number, colour: string) => {
        ctx.globalAlpha = alpha
        ctx.strokeStyle = colour
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
      ctx.lineWidth = 1
      const links: [Dot, Dot][] = []
      dots.forEach((a, i) => {
        for (let j = i + 1; j < dots.length; j++) {
          const dist = Math.hypot(a.x - dots[j].x, a.y - dots[j].y)
          if (dist < LINK) { line(a, dots[j], 0.32 * (1 - dist / LINK), colours[0]); links.push([a, dots[j]]) }
        }
        const near = Math.hypot(a.x - mouse.x, a.y - mouse.y)
        if (near < 190) line(mouse, a, 0.6 * (1 - near / 190), colours[1])
        ctx.globalAlpha = near < 190 ? 0.95 : 0.55
        ctx.fillStyle = near < 190 ? colours[1] : colours[0]
        ctx.beginPath()
        ctx.arc(a.x, a.y, near < 190 ? 2.6 : 1.8, 0, Math.PI * 2)
        ctx.fill()
      })

      if (links.length && messages.length < 6 && Math.random() < dt * 4) {
        const [a, b] = links[Math.floor(Math.random() * links.length)]
        messages.push({ a, b, t: 0 })
      }
      // A message ends early if its two dots have drifted apart.
      messages = messages.filter((m) => (m.t += dt * 1.1) < 1 && Math.hypot(m.a.x - m.b.x, m.a.y - m.b.y) < LINK)
      for (const { a, b, t } of messages) {
        ctx.globalAlpha = Math.sin(t * Math.PI)
        ctx.fillStyle = colours[1]
        ctx.beginPath()
        ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 3, 0, Math.PI * 2)
        ctx.fill()
      }
      for (const v of waves) {
        ctx.globalAlpha = 0.5 * (1 - v.r / 700)
        ctx.strokeStyle = colours[1]
        ctx.beginPath()
        ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    // Nothing to do while it is hidden, as on the phone chat page.
    const loop = (time: number) => {
      if (w) draw(time)
      if (w && !calm()) frame = requestAnimationFrame(loop)
    }
    const size = new ResizeObserver(() => { cancelAnimationFrame(frame); fit(); loop(performance.now()) })
    size.observe(el)
    const move = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY }
    const leave = () => { mouse.x = mouse.y = -999 }
    const click = (e: PointerEvent) => { if (!calm() && waves.length < 4) waves.push({ x: e.clientX, y: e.clientY, r: 0 }) }
    addEventListener('pointermove', move)
    addEventListener('pointerdown', click)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', click)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
  return <canvas ref={canvas} className={`backdrop ${className}`} aria-hidden="true" />
}
