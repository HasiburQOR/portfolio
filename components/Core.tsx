'use client'
import { useEffect, useRef, useState } from 'react'
import { calm } from './fx'
import { cloud, N, type Shape } from './shapes'

export type Mood = 'idle' | 'listening' | 'thinking' | 'speaking'
export const MOOD_LABEL: Record<Mood, string> = { idle: 'Online', listening: 'Listening', thinking: 'Thinking', speaking: 'Answering' }

// How the core behaves in each mood. It glides between them rather than jumping.
const MOODS: Record<Mood, { spin: number; glow: number; swell: number; wave: number; scan: number }> = {
  idle: { spin: 0.25, glow: 0.4, swell: 0, wave: 0.12, scan: 0 },
  listening: { spin: 0.5, glow: 0.65, swell: 0.1, wave: 0.35, scan: 0 },
  thinking: { spin: 2.4, glow: 0.75, swell: -0.2, wave: 0.15, scan: 1 },
  speaking: { spin: 0.8, glow: 1, swell: 0.12, wave: 1, scan: 0 },
}

const TAU = Math.PI * 2

/** The assistant's "face": a globe of dots inside turning rings. It leans towards the pointer, and the dots can regroup into a picture. */
export default function Core({ mood, shape = 'globe' }: { mood: Mood; shape?: Shape }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const target = useRef({ mood, shape })
  const redraw = useRef(() => {})
  useEffect(() => { target.current = { mood, shape }; redraw.current() }, [mood, shape])

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const now = { ...MOODS.idle }
    let frame = 0
    let last = performance.now()
    let turn = 0
    let count = 0
    let colours = ['', '', '']
    const dots = cloud(target.current.shape).points.flat()
    let flat = cloud(target.current.shape).flat ? 1 : 0
    const lean = { x: 0, y: 0, tx: 0, ty: 0 }

    const readColours = () => {
      const css = getComputedStyle(el) // so a button can recolour its own core
      colours = ['--accent', '--accent2', '--yellow'].map((n) => css.getPropertyValue(n))
    }
    const fit = () => {
      const scale = Math.min(devicePixelRatio || 1, 2)
      el.width = el.clientWidth * scale
      el.height = el.clientHeight * scale
    }
    const follow = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      lean.tx = Math.max(-1, Math.min(1, (e.clientX - box.left - box.width / 2) / 500))
      lean.ty = Math.max(-1, Math.min(1, (e.clientY - box.top - box.height / 2) / 400))
    }

    const draw = (time: number) => {
      const dt = Math.max(0, Math.min(0.05, (time - last) / 1000))
      last = time
      if (count++ % 30 === 0) readColours()
      const want = MOODS[target.current.mood]
      const picture = cloud(target.current.shape)
      const ease = calm() ? 1 : Math.min(1, dt * 4.5)
      flat += ((picture.flat ? 1 : 0) - flat) * ease
      for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) dots[i * 3 + c] += (picture.points[i][c] - dots[i * 3 + c]) * ease
      for (const k of Object.keys(now) as (keyof typeof now)[]) now[k] += (want[k] - now[k]) * Math.min(1, dt * 5)
      lean.x += (lean.tx - lean.x) * Math.min(1, dt * 4)
      lean.y += (lean.ty - lean.y) * Math.min(1, dt * 4)
      turn += dt * now.spin

      const t = time / 1000
      const [accent, hot, bright] = colours
      const R = Math.min(el.width, el.height) / 2
      const mini = el.clientWidth < 50 // inside a button: fewer, larger dots and one ring
      const breath = 1 + Math.sin(t * 1.6) * 0.025
      // Uneven, speech-like rhythm.
      const voice = now.wave * (0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 5.3 + 1) + 0.25 * Math.sin(t * 17))
      ctx.setTransform(1, 0, 0, 1, el.width / 2, el.height / 2)
      ctx.clearRect(-R * 2, -R * 2, R * 4, R * 4)
      ctx.lineCap = 'butt'

      // Glow
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.85)
      halo.addColorStop(0, hot)
      halo.addColorStop(1, 'transparent')
      ctx.globalAlpha = now.glow * (0.2 + 0.1 * voice)
      ctx.fillStyle = halo
      ctx.fillRect(-R, -R, R * 2, R * 2)

      const arc = (radius: number, from: number, length: number, width: number, colour: string, alpha: number) => {
        ctx.globalAlpha = alpha
        ctx.strokeStyle = colour
        ctx.lineWidth = width * R
        ctx.beginPath()
        ctx.arc(0, 0, radius * R, from, from + length)
        ctx.stroke()
      }
      // Outer dial
      if (!mini) for (let i = 0; i < 72; i++) arc(0.95, (i / 72) * TAU + turn * 0.12, 0.012, i % 6 ? 0.025 : 0.06, accent, i % 6 ? 0.45 : 0.9)
      // Broken rings, turning against each other
      for (let i = 0; i < 3; i++) arc(0.86, (i / 3) * TAU - turn * (mini ? 2 : 0.5), 1.35, mini ? 0.12 : 0.025, accent, 0.85)
      if (!mini) for (let i = 0; i < 2; i++) arc(0.79, (i / 2) * TAU + turn * 0.8, 0.9, 0.012, bright, 0.7)
      // Sweep while thinking
      if (now.scan > 0.02) for (let i = 0; i < 24; i++) arc(0.9, turn * 1.6 - i * 0.045, 0.05, 0.05, hot, now.scan * (1 - i / 24))
      // Voice ring
      if (!mini) for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU
        const level = now.wave * (0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + t * 6) * Math.sin(i * 0.37 - t * 4.1)))
        ctx.globalAlpha = 0.35 + 0.6 * level
        ctx.strokeStyle = hot
        ctx.lineWidth = R * 0.016
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * R * 0.63, Math.sin(a) * R * 0.63)
        ctx.lineTo(Math.cos(a) * R * (0.645 + 0.11 * level), Math.sin(a) * R * (0.645 + 0.11 * level))
        ctx.stroke()
      }

      // Globe
      const size = R * 0.5 * breath * (1 + now.swell + voice * 0.06)
      const around = ((turn + Math.PI) % TAU) - Math.PI
      const yaw = around * (1 - flat) + Math.sin(t * 0.7) * 0.4 * flat + lean.x * (0.9 - 0.65 * flat)
      const tilt = 0.35 - 0.27 * flat + lean.y * (0.7 - 0.45 * flat)
      const [sy, cy, sx, cx] = [Math.sin(yaw), Math.cos(yaw), Math.sin(tilt), Math.cos(tilt)]
      for (let i = 0; i < N * 3; i += mini ? 15 : 3) {
        const [x, y, z] = [dots[i], dots[i + 1], dots[i + 2]]
        const ripple = 1 + now.wave * (0.14 - 0.1 * flat) * Math.sin(y * 6 + t * 7) + now.scan * 0.16 * Math.sin(x * 7 + z * 5 + t * 8)
        const x1 = x * cy + z * sy
        const z1 = z * cy - x * sy
        const y1 = y * cx - z1 * sx
        const depth = Math.max(0, Math.min(1, (y * sx + z1 * cx + 1) / 2))
        ctx.globalAlpha = 0.18 + 0.82 * depth
        ctx.fillStyle = depth > 0.75 ? bright : accent
        ctx.beginPath()
        ctx.arc((x1 * ripple + lean.x * 0.1) * size, (y1 * ripple + lean.y * 0.1) * size, R * (mini ? 0.04 + 0.06 * depth : 0.007 + 0.013 * depth), 0, TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
    // Stops while it is hidden. The size observer starts it again.
    const loop = (time: number) => {
      if (!el.width) return
      draw(time)
      if (!calm()) frame = requestAnimationFrame(loop)
    }

    const restart = (now?: unknown) => { cancelAnimationFrame(frame); if (now === true) loop(performance.now()); else frame = requestAnimationFrame(loop) }
    redraw.current = () => { if (calm()) restart() }
    const size = new ResizeObserver(() => { fit(); restart(true) }) // resizing wipes a canvas
    size.observe(el)
    fit()
    frame = requestAnimationFrame(loop)
    addEventListener('pointermove', follow)
    addEventListener('booted', restart) // also sent when animations are switched back on
    return () => { cancelAnimationFrame(frame); size.disconnect(); removeEventListener('pointermove', follow); removeEventListener('booted', restart) }
  }, [])

  return <canvas ref={canvas} className="core" aria-hidden="true" />
}

/** Reveals text as if it were being spoken. Text that was already there on arrival shows at once. */
export function useTyped(text: string, id: number, live: boolean) {
  const [shown, setShown] = useState({ id, n: live ? 0 : Infinity })
  const n = shown.id === id ? shown.n : 0
  useEffect(() => {
    if (n >= text.length) return
    if (calm()) return setShown({ id, n: Infinity })
    // Catches up faster when a lot is waiting, so long answers never drag.
    const t = setTimeout(() => setShown({ id, n: n + Math.max(4, Math.ceil((text.length - n) / 30)) }), 24)
    return () => clearTimeout(t)
  }, [text, id, n])
  // Hides a half-typed [1] marker.
  return { text: n >= text.length ? text : text.slice(0, n).replace(/\[\d*$/, ''), typing: n < text.length }
}
