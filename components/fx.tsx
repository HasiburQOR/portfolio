'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { profile } from '@/content/profile'
import Core from './Core'
import type { Item } from './types'

// Motion only, and the page is complete without any of it. It is on by
// default; the switch in the top bar turns it off.

export const calm = () => document.documentElement.dataset.motion !== 'on'
const BOOT_MS = 2300

/** Runs fn now, or when the boot screen has gone. */
function afterBoot(fn: () => void) {
  if (!document.documentElement.dataset.boot) { fn(); return () => {} }
  addEventListener('booted', fn, { once: true })
  return () => removeEventListener('booted', fn)
}

function endBoot() {
  if (!document.documentElement.dataset.boot) return
  delete document.documentElement.dataset.boot
  dispatchEvent(new Event('booted'))
}

/** Start-up log, shown once per visit. app/layout.tsx decides whether to show it, before first paint. */
export function Boot({ projects }: { projects: Item[] }) {
  useEffect(() => {
    if (!document.documentElement.dataset.boot) return
    const timer = setTimeout(endBoot, BOOT_MS)
    addEventListener('keydown', endBoot)
    return () => { clearTimeout(timer); removeEventListener('keydown', endBoot) }
  }, [])
  const github = projects.filter((p) => p.repo).length
  const lines = [
    'Started the display manager',
    'Mounted /home/hasibur',
    `Loaded ${github} GitHub projects`,
    `Loaded ${projects.length - github} work projects`,
    'Reached the knowledge base',
    'Started the AI assistant',
    'Opened the Hyprland desktop',
  ]
  return (
    <div className="boot" onClick={endBoot}>
      <Core mood="thinking" />
      <div aria-hidden="true">
        <p>Hasibur Rahman&apos;s portfolio</p>
        {lines.map((l, i) => <p key={l} style={{ '--n': i } as React.CSSProperties}>[<b>  OK  </b>] {l}</p>)}
        <p style={{ '--n': lines.length + 1 } as React.CSSProperties}>Welcome<span className="cursor" /></p>
      </div>
      <button className="btn">Skip intro</button>
    </div>
  )
}

/** The dithered photo develops dot by dot; hovering reveals the real one. */
let visited = false
export function Portrait() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const img = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    const el = canvas.current!
    const pic = img.current!
    const first = !visited
    visited = true
    // On a first load without the boot screen the photo is already showing, so leave it.
    if (calm() || (first && !document.documentElement.dataset.boot)) return
    let frame = 0
    let live = true
    const done = () => { pic.style.visibility = ''; el.hidden = true }
    const play = async () => {
      try { await pic.decode() } catch { return done() }
      const ctx = el.getContext('2d')
      if (!live || !ctx) return
      const { width, height } = el
      ctx.drawImage(pic, 0, 0, width, height)
      const full = ctx.getImageData(0, 0, width, height)
      const out = ctx.createImageData(width, height)
      // Each dot appears when a sweep from the top passes it, give or take some noise.
      const when = Float32Array.from({ length: width * height }, (_, i) => (Math.floor(i / width) / height) * 0.6 + Math.random() * 0.4)
      const started = performance.now()
      const draw = (now: number) => {
        const t = (now - started) / 1100
        for (let i = 0; i < when.length; i++) if (when[i] <= t) for (let c = 0; c < 4; c++) out.data[i * 4 + c] = full.data[i * 4 + c]
        ctx.putImageData(out, 0, 0)
        if (t < 1) frame = requestAnimationFrame(draw)
        else done()
      }
      ctx.clearRect(0, 0, width, height)
      frame = requestAnimationFrame(draw)
    }
    pic.style.visibility = 'hidden'
    el.hidden = false
    const cancel = afterBoot(play)
    return () => { live = false; cancel(); cancelAnimationFrame(frame); done() }
  }, [])
  return (
    <div className="portrait" onPointerEnter={(e) => {
      const box = e.currentTarget.getBoundingClientRect()
      e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`)
      e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`)
    }}>
      <img ref={img} src="/hasibur-dither.png" width={144} height={180} alt="Portrait of Hasibur Rahman" />
      <canvas ref={canvas} width={144} height={180} hidden aria-hidden="true" />
      <img className="real" src="/hasibur.webp" width={480} height={600} alt="" aria-hidden="true" />
    </div>
  )
}

/** A small terminal that types real commands about the work. Decorative, so it can be paused. */
export function LiveTerminal({ projects }: { projects: Item[] }) {
  const pick = (ps: Item[]) => ps.slice(0, 7).map((p) => ['', p.name])
  const scenes: { cmd: string; out: string[][] }[] = [
    { cmd: './ship new-app', out: profile.pipeline.map(([k]) => ['done', k]) },
    { cmd: 'ls ~/projects/github', out: pick(projects.filter((p) => p.repo)) },
    { cmd: 'ls ~/projects/work', out: pick(projects.filter((p) => !p.repo)) },
  ].filter((s) => s.out.length)
  // Starts on a finished scene, so it also reads well without JavaScript.
  const [at, setAt] = useState({ scene: 0, step: 999 })
  const [paused, setPaused] = useState(false)
  const { cmd, out } = scenes[at.scene]
  const end = cmd.length + out.length

  useEffect(() => {
    if (calm()) return setPaused(true)
    if (document.documentElement.dataset.boot) return afterBoot(() => setAt({ scene: 0, step: 0 }))
  }, [])
  useEffect(() => {
    if (paused || document.documentElement.dataset.boot) return
    const finished = at.step >= end
    const wait = finished ? 3600 : at.step < cmd.length ? 45 + Math.random() * 60 : at.scene === 0 ? 420 : 110
    const t = setTimeout(() => setAt(finished ? { scene: (at.scene + 1) % scenes.length, step: 0 } : { ...at, step: at.step + 1 }), wait)
    return () => clearTimeout(t)
  }, [at, paused, end, cmd.length, scenes.length])

  const shown = Math.max(0, at.step - cmd.length)
  const working = at.scene === 0 && at.step >= cmd.length && at.step < end
  return (
    <div className="live">
      <div aria-hidden="true">
        <p><span className="prompt">~ $ </span>{cmd.slice(0, at.step)}{at.step < cmd.length && <span className="cursor" />}</p>
        {out.slice(0, shown).map(([tag, text]) => <p key={text}>{tag && <span className="prompt">[{tag}] </span>}{text}</p>)}
        {working && <p><span className="spinner" /> {out[shown][1]}</p>}
      </div>
      <button onClick={() => setPaused(!paused)}>{paused ? 'Play' : 'Pause'}</button>
    </div>
  )
}

const GLYPHS = '#%&@$*+=<>/\\|{}[]01'
/** Text that settles out of random characters. The element it sits in needs an aria-label. */
export function Scramble({ text }: { text: string }) {
  const [shown, setShown] = useState(text)
  useLayoutEffect(() => {
    if (calm()) return setShown(text)
    const started = performance.now()
    let frame = 0
    const draw = (now: number) => {
      const solved = ((now - started) / 480) * text.length
      setShown([...text].map((c, i) => (i < solved || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(''))
      if (solved < text.length) frame = requestAnimationFrame(draw)
    }
    draw(started)
    return () => cancelAnimationFrame(frame)
  }, [text])
  return <>{shown}</>
}

/** Counts up to a number. Anything else, like "24/7", is shown as it is. */
export function Count({ text }: { text: string }) {
  const [shown, setShown] = useState(text)
  useLayoutEffect(() => {
    const end = Number(text)
    if (calm() || !end) return setShown(text)
    const started = performance.now()
    let frame = 0
    const draw = (now: number) => {
      const t = Math.min(1, Math.max(0, now - started) / 900)
      setShown(String(Math.round(end * (1 - (1 - t) ** 3))))
      if (t < 1) frame = requestAnimationFrame(draw)
    }
    draw(started)
    return () => cancelAnimationFrame(frame)
  }, [text])
  return <>{shown}</>
}

/** Slides the highlight (the ::before) from the last current item to the new one. */
export function useGlide(box: React.RefObject<HTMLElement | null>, current: string) {
  const last = useRef<{ x: number; y: number; w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('[aria-current]')
    if (!el) { last.current = null; return }
    const to = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }
    const from = last.current
    last.current = to
    if (!from || calm() || !to.w || (from.x === to.x && from.y === to.y)) return
    el.animate(
      [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.w / to.w}, ${from.h / to.h})` }, { transform: 'none' }],
      { duration: 380, easing: 'cubic-bezier(0.05, 0.9, 0.1, 1.05)', pseudoElement: '::before' },
    )
  }, [box, current])
}

/** Switches theme with a circle that grows from the button. */
export function wipe(change: () => void, from?: { clientX: number; clientY: number }) {
  if (!document.startViewTransition || calm()) return change()
  const x = from?.clientX || innerWidth / 2
  const y = from?.clientY || innerHeight / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  document.startViewTransition(change).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 550, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {})
}

/** The "matrix" command. Any key or click closes it. */
export function Matrix({ onClose }: { onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    const size = 18
    let drops: number[] = []
    const fit = () => {
      el.width = innerWidth
      el.height = innerHeight
      drops = Array.from({ length: Math.ceil(innerWidth / size) }, () => -Math.random() * 40)
    }
    fit()
    const css = getComputedStyle(document.documentElement)
    const [head, tail] = [css.getPropertyValue('--accent2'), css.getPropertyValue('--accent')]
    const letters = 'アイウエオカキクケコサシスセソハヒフヘホ0123456789{}<>/='
    const any = () => letters[Math.floor(Math.random() * letters.length)]
    const timer = setInterval(() => {
      ctx.fillStyle = 'rgb(29 32 33 / 0.12)'
      ctx.fillRect(0, 0, el.width, el.height)
      ctx.font = `${size}px monospace`
      drops.forEach((y, i) => {
        ctx.fillStyle = tail
        ctx.fillText(any(), i * size, (y - 1) * size)
        ctx.fillStyle = head
        ctx.fillText(any(), i * size, y * size)
        drops[i] = y * size > el.height && Math.random() > 0.96 ? 0 : y + 1
      })
    }, 45)
    const key = (e: KeyboardEvent) => { if (!e.repeat) { e.preventDefault(); e.stopPropagation(); onClose() } }
    addEventListener('keydown', key, true)
    addEventListener('resize', fit)
    return () => { clearInterval(timer); removeEventListener('keydown', key, true); removeEventListener('resize', fit) }
  }, [onClose])
  return <div className="matrix" onClick={onClose}><canvas ref={canvas} aria-hidden="true" /><button className="btn solid">Press any key to go back</button></div>
}

/** Saves the visitor's choice. Turning motion on replays the intro. */
export function setMotion(on: boolean) {
  const root = document.documentElement
  root.dataset.motion = on ? 'on' : 'off'
  if (on) root.dataset.boot = '1'
  else endBoot()
  try { localStorage.motion = root.dataset.motion; sessionStorage.booted = 1 } catch {}
}
