'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LABELS, WORKSPACES, type Go, type Item } from './types'

type Action = { label: string; hint: string; run: () => void }

export default function Launcher({ projects, go, ask, toggleTheme, toggleMotion, onClose }: {
  projects: Item[]; go: Go; ask: (q: string) => void; toggleTheme: () => void; toggleMotion: () => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const listbox = useRef<HTMLUListElement>(null)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)

  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => { listbox.current?.children[index]?.scrollIntoView({ block: 'nearest' }) }, [index])

  const actions = useMemo<Action[]>(() => {
    const q = query.trim().toLowerCase()
    const all: (Action & { search: string })[] = [
      ...WORKSPACES.map((w) => ({ label: LABELS[w], hint: 'page', search: LABELS[w], run: () => go(w) })),
      ...projects.map((p) => ({ label: p.name, hint: p.repo ? 'GitHub project' : 'work project', search: `${p.name} ${p.kind} ${p.summary} ${p.stack.join(' ')}`, run: () => go(`projects/${p.slug}`) })),
      { label: 'Switch light or dark mode', hint: 'setting', search: 'theme light dark switch', run: toggleTheme },
      { label: 'Turn animations on or off', hint: 'setting', search: 'animations motion on off turn', run: toggleMotion },
      { label: 'Simple view', hint: 'one page', search: 'simple plain view recruiter resume cv print', run: () => { location.href = '/plain' } },
    ]
    const found: Action[] = all.filter((a) => q.split(/\s+/).every((w) => a.search.toLowerCase().includes(w)))
    if (q) found.push({ label: `Ask the AI: ${query.trim()}`, hint: 'question', run: () => ask(query.trim()) })
    return found
  }, [query, projects, go, ask, toggleTheme, toggleMotion])

  const choose = (a?: Action) => {
    if (!a) return
    onClose()
    a.run()
  }

  return (
    <dialog ref={dialog} className="rofi" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()} aria-label="Search">
      <input
        autoFocus
        value={query}
        maxLength={500}
        onChange={(e) => { setQuery(e.target.value); setIndex(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setIndex((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + actions.length) % actions.length)
          } else if (e.key === 'Enter') {
            e.preventDefault()
            choose(actions[index])
          }
        }}
        placeholder="Search, or type a question"
        role="combobox"
        aria-expanded="true"
        aria-controls="rofi-list"
        aria-activedescendant={`rofi-${index}`}
        aria-label="Search projects and pages"
      />
      <button className="rofi-close" onClick={onClose}>Close</button>
      <ul id="rofi-list" role="listbox" ref={listbox} aria-label="Results">
        {actions.map((a, i) => (
          <li key={a.label} id={`rofi-${i}`} role="option" aria-selected={i === index} onMouseMove={() => setIndex(i)} onClick={() => choose(a)}>
            <span>{a.label}</span><span className="hint">{a.hint}</span>
          </li>
        ))}
      </ul>
    </dialog>
  )
}
