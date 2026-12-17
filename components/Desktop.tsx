'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { profile } from '@/content/profile'
import type { AskEvent, Turn } from '@/lib/events'
import { LABELS, WORKSPACES, type Entry, type Go, type Item, type Workspace } from './types'
import Terminal from './Terminal'
import Launcher from './Launcher'
import Backdrop from './Backdrop'
import Core from './Core'
import { shapeOf } from './shapes'
import { Boot, calm, Count, LiveTerminal, Matrix, Portrait, Scramble, setMotion, useGlide, wipe } from './fx'

/** Position in a list, so CSS can stagger it. */
const nth = (n: number) => ({ '--n': n }) as React.CSSProperties

const HELP = `Type a question, or one of these:
  ls              list projects
  open <name>     open a project
  whoami          who I am
  skills          what I work with
  contact         how to reach me
  theme           switch light or dark
  matrix          see for yourself
  clear           clear the terminal

Keys: 1-5 switch workspace, j and k move through projects, / searches.`

function Window({ title, path, area, main, children }: { title: string; path?: string; area?: string; main?: boolean; children: React.ReactNode }) {
  return (
    <section className={`win${main ? ' main' : ''}`} style={area ? { gridArea: area } : undefined}>
      <h2 className="win-title">{title}{path && <span className="path" aria-hidden="true">{path}</span>}</h2>
      <div className="win-body">{children}</div>
    </section>
  )
}

function Rows({ items, selected, onPick, onPoint, compact }: { items: Item[]; selected?: string; onPick: (p: Item) => void; onPoint?: (i: number) => void; compact?: boolean }) {
  const list = useRef<HTMLUListElement>(null)
  useGlide(list, selected ?? '')
  return (
    <ul className="rows" ref={list}>
      {items.map((p, i) => (
        <li key={p.slug} style={nth(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && onPoint?.(i)} onFocus={() => onPoint?.(i)}>
          <button data-row className={`row${p.featured && !compact ? ' key' : ''}`} aria-current={p.slug === selected || undefined} onClick={() => onPick(p)}>
            <span className="row-name">{p.name}</span>
            <span className="row-kind">{p.kind}</span>
            {!compact && <span className="row-sum">{p.summary}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Key numbers about a project, counting up. */
function Facts({ items = [] }: { items?: string[] }) {
  return (
    <ul className="facts">
      {items.map((f, i) => {
        const [number, ...words] = f.split(' ')
        return <li key={f} style={nth(i)}><b><Count text={number} /></b><span>{words.join(' ')}</span></li>
      })}
    </ul>
  )
}

const TURN_MS = 7000
/** The key projects, presented one at a time. Pointing at one holds it. */
function Showcase({ items, go }: { items: Item[]; go: Go }) {
  const [at, setAt] = useState(0)
  const [held, setHeld] = useState(false)
  const p = items[at % items.length]
  useEffect(() => {
    if (held || calm() || items.length < 2) return
    const t = setTimeout(() => setAt((n) => (n + 1) % items.length), TURN_MS)
    return () => clearTimeout(t)
  }, [at, held, items.length])
  return (
    <div onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className={`spot${held ? ' held' : ''}`}>
        <Core mood={held ? 'speaking' : 'listening'} shape={shapeOf(p.slug)} />
        <div key={p.slug} className="spot-text">
          <h3 aria-label={p.name}><Scramble text={p.name} /></h3>
          <p>{p.summary}</p>
          <Facts items={p.facts} />
        </div>
        <span key={`${p.slug}${held}`} className="spot-time" style={{ animationDuration: `${TURN_MS}ms` }} />
      </div>
      <Rows compact items={items} selected={p.slug} onPoint={setAt} onPick={(x) => go(`projects/${x.slug}`)} />
    </div>
  )
}

function Links({ p, children }: { p: Item; children?: React.ReactNode }) {
  return (
    <div className="actions">
      {p.repo && <a className="btn solid" href={p.repo.url} target="_blank" rel="noreferrer">View the code on GitHub</a>}
      {p.live && <a className="btn solid" href={p.live} target="_blank" rel="noreferrer">Open live site</a>}
      {children}
    </div>
  )
}

function Detail({ p, ask }: { p: Item; ask: (q: string) => void }) {
  // The core "presents" a key project for a moment, then settles.
  const [talking, setTalking] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setTalking(false), 2600)
    return () => clearTimeout(t)
  }, [])
  return (
    <article className="detail">
      <p className="dim">{p.featured && <span className="badge">Key project</span>}{p.repo ? 'Public project, the code is on GitHub' : 'Built at work, so the code is private'}</p>
      <h3 aria-label={p.name}><Scramble text={p.name} /></h3>
      <p className="lead">{p.summary}</p>
      {p.featured && <div className="hud"><Core mood={talking ? 'speaking' : 'idle'} shape={shapeOf(p.slug)} /><Facts items={p.facts} /></div>}
      <Links p={p}><button className="btn" onClick={() => ask(`Tell me about ${p.name}`)}><Core mood="listening" />Ask AI about this</button></Links>
      {p.note && <p className="note">{p.note}</p>}
      {p.features.length > 0 && <h4>What it does</h4>}
      {p.features.length > 0 && <ul className="features">{p.features.map((f, i) => <li key={f} style={nth(i)}>{f}</li>)}</ul>}
      <h4>Built with</h4>
      <p className="stack">{p.stack.map((s, i) => <span key={s} style={nth(i)}>{s}</span>)}</p>
      {p.repo && p.repo.files.length > 0 && (
        <>
          <h4>Files in this project</h4>
          <ul className="files">
            {p.repo.files.slice(0, 12).map((f) => <li key={f}>{f}</li>)}
            {p.repo.files.length > 12 && <li className="dim">and {p.repo.files.length - 12} more</li>}
          </ul>
        </>
      )}
    </article>
  )
}

export default function Desktop({ projects }: { projects: Item[] }) {
  const [space, setSpace] = useState<Workspace>('home')
  const [slug, setSlug] = useState<string>()
  const [direction, setDirection] = useState(0)
  const [filter, setFilter] = useState('key')
  const [log, setLog] = useState<Entry[]>([])
  const [launcher, setLauncher] = useState(false)
  const [time, setTime] = useState('')
  const [copied, setCopied] = useState('')
  const [light, setLight] = useState(false)
  const [moving, setMoving] = useState(false)
  const [replay, setReplay] = useState(0)
  const toggleMotion = () => {
    setMotion(!moving)
    setMoving(!moving)
    setReplay((n) => n + 1)
    scrollTo(0, 0)
  }
  const [matrix, setMatrix] = useState(false)
  const closeMatrix = useCallback(() => setMatrix(false), [])
  const spaceRef = useRef<Workspace>('home')
  const logRef = useRef<Entry[]>([])
  const nextId = useRef(1)
  useEffect(() => { logRef.current = log }, [log])

  const github = projects.filter((p) => p.repo)
  const work = projects.filter((p) => !p.repo)
  const featured = projects.filter((p) => p.featured)
  const key = featured.length ? featured : projects.slice(0, 7)

  // The address bar is the source of truth, so Back and shared links work.
  useEffect(() => {
    const read = () => {
      const [w, s] = location.hash.replace(/^#\/?/, '').split('/')
      const next = WORKSPACES.find((x) => x === w) ?? 'home'
      setDirection(Math.sign(WORKSPACES.indexOf(next) - WORKSPACES.indexOf(spaceRef.current)))
      spaceRef.current = next
      setSpace(next)
      const project = projects.find((p) => p.slug === s)
      setSlug(next === 'projects' ? project?.slug : undefined)
      if (project) setFilter((f) => (f === 'all' || (f === 'key' && project.featured) ? f : project.featured ? 'key' : project.repo ? 'github' : 'work'))
    }
    // On phones the page itself scrolls, so start each view at the top.
    const move = () => { read(); scrollTo(0, 0) }
    read()
    addEventListener('hashchange', move)
    return () => removeEventListener('hashchange', move)
  }, [projects])

  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    tick()
    setLight(document.documentElement.dataset.theme === 'light')
    setMoving(!calm())
    const timer = setInterval(tick, 10_000)
    return () => clearInterval(timer)
  }, [])

  const go = useCallback<Go>((target) => { location.hash = `/${target}` }, [])
  const toggleTheme = useCallback((from?: { clientX: number; clientY: number }) => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'
    wipe(() => { document.documentElement.dataset.theme = next }, from)
    setLight(next === 'light')
    try { localStorage.theme = next } catch {}
  }, [])

  const askModel = useCallback(async (question: string) => {
    const id = nextId.current++
    const history: Turn[] = logRef.current
      .filter((e) => e.kind === 'ask' && !e.failed && e.text)
      .slice(-3)
      .flatMap((e) => [{ role: 'user', content: e.input } as Turn, { role: 'assistant', content: e.text } as Turn])
    const patch = (fn: (e: Entry) => Partial<Entry>) => setLog((l) => l.map((e) => (e.id === id ? { ...e, ...fn(e) } : e)))
    setLog((l) => [...l, { id, input: question, kind: 'ask', text: '', sources: [], busy: true }])
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
      })
      if (!res.ok || !res.body) {
        const { error } = await res.json().catch(() => ({ error: '' }))
        return patch(() => ({ text: error || "The assistant didn't respond. Try again in a moment.", busy: false, failed: true }))
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += value
        const lines = buffer.split('\n')
        buffer = lines.pop()!
        for (const line of lines) {
          const event = JSON.parse(line) as AskEvent
          if (event.type === 'sources') patch(() => ({ sources: event.sources, quoted: event.mode === 'quote' }))
          else patch((e) => ({ text: e.text + event.text }))
        }
      }
      patch(() => ({ busy: false }))
    } catch {
      patch((e) => ({ text: e.text || "Couldn't reach the assistant. Check your connection and try again.", busy: false, failed: true }))
    }
  }, [])

  const run = useCallback((input: string) => {
    const [cmd, ...rest] = input.split(/\s+/)
    const arg = rest.join(' ').toLowerCase()
    const print = (text: string) => setLog((l) => [...l, { id: nextId.current++, input, kind: 'command', text, sources: [] }])
    if (!arg) {
      switch (cmd.toLowerCase()) {
        case 'help': case '?': return print(HELP)
        case 'clear': return setLog([])
        case 'ls': case 'projects': return print(projects.map((p) => `${p.slug.padEnd(26)}${p.repo ? 'github' : 'case study'}`).join('\n'))
        case 'whoami': return print(`${profile.name}\n${profile.roles.join(', ')}\n\n${profile.intro}`)
        case 'skills': return print(Object.entries(profile.skills).map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n'))
        case 'contact': return print(`${profile.email}\n${profile.github}`)
        case 'matrix':
          if (calm()) return print('Turn animations on first, then try again.')
          setMatrix(true)
          return print('Welcome back.')
        case 'theme': toggleTheme(); return print('Theme switched.')
      }
    }
    if ((cmd === 'open' || cmd === 'cd' || cmd === 'cat') && arg) {
      const p = projects.find((x) => x.slug === arg || x.name.toLowerCase() === arg) ?? projects.find((x) => `${x.slug} ${x.name}`.toLowerCase().includes(arg))
      if (!p) return print(`No project called "${arg}". Type ls to see them all.`)
      print(`Opening ${p.name}`)
      return go(`projects/${p.slug}`)
    }
    void askModel(cmd === 'ask' && arg ? input.slice(4) : input)
  }, [projects, go, toggleTheme, askModel])

  const ask = useCallback((q: string) => { go('ask'); void askModel(q) }, [go, askModel])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return setLauncher(true) }
      const el = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, dialog')) return
      if (e.key === '/') { e.preventDefault(); return setLauncher(true) }
      if (/^[1-5]$/.test(e.key)) return go(WORKSPACES[Number(e.key) - 1])
      if (e.key === 'j' || e.key === 'k') {
        const rows = [...document.querySelectorAll<HTMLButtonElement>('[data-row]')]
        const at = rows.findIndex((r) => r.hasAttribute('aria-current'))
        const row = rows[Math.max(0, Math.min(rows.length - 1, at + (e.key === 'j' ? 1 : -1)))]
        row?.focus()
        row?.click()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [go])

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied('Copied') } catch { setCopied('Press Ctrl+C to copy') }
    setTimeout(() => setCopied(''), 2000)
  }

  const shown = { key, github, work }[filter] ?? projects
  const current = projects.find((p) => p.slug === slug) ?? shown[0]
  const next = shown[(shown.indexOf(current) + 1) % shown.length]

  const nav = useRef<HTMLElement>(null)
  useGlide(nav, space)
  // The window under the pointer gets a soft glow that follows it.
  const glow = (e: React.PointerEvent) => {
    const win = (e.target as Element).closest<HTMLElement>('.win')
    if (!win || e.pointerType === 'touch') return
    const box = win.getBoundingClientRect()
    win.style.setProperty('--mx', `${e.clientX - box.left}px`)
    win.style.setProperty('--my', `${e.clientY - box.top}px`)
  }

  return (
    <div className="desktop">
      {(space === 'ask' || space === 'contact') && <Backdrop key={`bg${replay}`} className={space} />}
      <Boot key={replay} projects={projects} />
      <header className="bar">
        <nav aria-label="Main menu" ref={nav}>
          {WORKSPACES.map((w) => (
            <a key={w} href={`#/${w}`} aria-current={space === w ? 'page' : undefined}>{w === 'ask' && <Core mood={log.some((e) => e.busy) ? 'thinking' : 'listening'} />}{LABELS[w]}</a>
          ))}
        </nav>
        <time className="clock">{time}</time>
        <div className="tray">
          <button onClick={() => setLauncher(true)}>Search</button>
          <button onClick={toggleTheme}>{light ? 'Dark mode' : 'Light mode'}</button>
          <button className="motion" onClick={toggleMotion}>{moving ? 'Animations off' : 'Animations on'}</button>
          <a href="/plain">Simple view</a>
        </div>
      </header>

      <main key={`${space}${replay}`} className={`tiles ${space}`} onPointerMove={glow} style={{ '--from': direction } as React.CSSProperties}>
        {space === 'home' && (
          <>
            <Window title="Welcome" path="~/whoami" area="who">
              <div className="who">
                <Portrait />
                <div>
                  <h1>Hi, I&apos;m Hasibur Rahman</h1>
                  <p className="lead">I build websites, business apps and AI chatbots that take over repetitive office work.</p>
                  <p className="dim">In under five months I built and launched 14 apps and bots on my own.</p>
                  <p className="actions">
                    <a className="btn solid" href="#/projects">See my projects</a>
                    <a className="btn" href="#/about">About me</a>
                    <a className="btn" href="#/contact">Contact me</a>
                  </p>
                </div>
                <LiveTerminal projects={projects} />
              </div>
            </Window>
            <Window title="Key projects" path="~/projects" area="work" main>
              <Showcase items={key} go={go} />
              <p className="more"><a href="#/projects" onClick={() => setFilter('all')}>See all {projects.length} projects</a><a href="#/projects" onClick={() => setFilter('github')}>See the {github.length} on GitHub</a></p>
            </Window>
            <Window title="Ask AI about me" path="kitty" area="ask"><Terminal log={log} run={run} go={go} /></Window>
          </>
        )}

        {space === 'projects' && (
          <>
            <Window title="My projects" path="~/projects" main>
              <div className="filters" role="group" aria-label="Show">
                {[['key', 'Key projects', key.length], ['github', 'On GitHub', github.length], ['work', 'Built at work', work.length], ['all', 'All', projects.length]].map(([id, label, n]) => (
                  <button key={id} aria-pressed={filter === id} onClick={() => { setFilter(String(id)); go('projects') }}>{label} <span>{n}</span></button>
                ))}
              </div>
              <Rows items={shown} selected={current.slug} onPick={(p) => go(`projects/${p.slug}`)} />
            </Window>
            <section className={`win preview${slug ? ' open' : ''}`}>
              <h2 className="win-title"><a className="back" href="#/projects">Back to all projects</a><span className="name">Project details</span><span className="path" aria-hidden="true">~/projects/{current.slug}</span></h2>
              <div className="win-body" key={current.slug}><Detail p={current} ask={ask} /><p className="more"><a href={`#/projects/${next.slug}`}>Next project: {next.name}</a></p></div>
            </section>
          </>
        )}

        {space === 'about' && (
          <>
            <Window title="Quick facts" path="fastfetch" area="fetch">
              <div className="fetch">
                <Portrait />
                <dl>
                  <div><dt>name</dt><dd>{profile.name}</dd></div>
                  <div><dt>roles</dt><dd>{profile.roles.join(', ')}</dd></div>
                  <div><dt>uses</dt><dd>Linux (Fedora with Hyprland)</dd></div>
                  <div><dt>speaks</dt><dd>{profile.languages.join(', ')}</dd></div>
                  {profile.interests.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
              </div>
            </Window>
            <Window title="Experience" path="git log" area="log" main>
              <h3>{profile.job.title}</h3>
              <p className="dim">{profile.job.company}, {profile.job.from} to {profile.job.to}</p>
              <p className="lead">{profile.intro}</p>
              <ol className="commits">
                {profile.job.points.map(([k, v], i) => <li key={k} style={nth(i)}><strong>{k}</strong><p>{v}</p></li>)}
              </ol>
            </Window>
            <Window title="Skills" path="~/skills" area="skills">
              <dl className="skills">
                {Object.entries(profile.skills).map(([k, v], i) => <div key={k} style={nth(i)}><dt>{k}</dt><dd>{v.join(', ')}</dd></div>)}
              </dl>
            </Window>
            <Window title="How I work" path="~/pipeline" area="ship">
              <ol className="ship">{profile.pipeline.map(([k, v], i) => <li key={k} style={nth(i)}><strong>{k}</strong><span>{v}</span></li>)}</ol>
            </Window>
          </>
        )}

        {space === 'ask' && <Window title="Ask AI about me" path="kitty" main><Terminal log={log} run={run} go={go} autoFocus /></Window>}

        {space === 'contact' && (
          <Window title="Contact me" path="~/contact" main>
            <div className="contact">
              <h3>Have something that should be automated?</h3>
              <p className="lead">Email is the best way to reach me.</p>
              <p className="mail"><a href={`mailto:${profile.email}`} aria-label={profile.email}><Scramble text={profile.email} /></a></p>
              <div className="actions">
                <a className="btn solid" href={`mailto:${profile.email}`}>Write an email</a>
                <button className="btn" onClick={() => copy(profile.email)}>Copy address</button>
                <span role="status" className="dim">{copied}</span>
              </div>
              <ul className="links">
                <li><a href={profile.github} target="_blank" rel="noreferrer">github.com/HasiburQOR</a><span>code</span></li>
                <li><a href={profile.live} target="_blank" rel="noreferrer">dashboard.binomargroup.com</a><span>apps I built at work</span></li>
              </ul>
            </div>
          </Window>
        )}
      </main>

      {launcher && <Launcher projects={projects} go={go} ask={ask} toggleTheme={() => toggleTheme()} toggleMotion={toggleMotion} onClose={() => setLauncher(false)} />}
      {matrix && <Matrix onClose={closeMatrix} />}
    </div>
  )
}
