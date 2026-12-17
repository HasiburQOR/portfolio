'use client'
import { useEffect, useRef, useState } from 'react'
import Core, { MOOD_LABEL, useTyped, type Mood } from './Core'
import type { Entry, Go } from './types'

const SUGGESTIONS = ['What does Hasibur do?', 'Show me the work projects', 'Tell me about the AI chatbot', 'How can I contact Hasibur?']

/** Turns [1] markers into buttons that open the source. */
function Answer({ entry, text, typing, go }: { entry: Entry; text: string; typing: boolean; go: Go }) {
  return (
    <p className="answer">
      {text.split(/(\[\d+\]|https?:\/\/[^\s,)]+[^\s,.)])/).map((part, i) => {
        const source = entry.sources.find((s) => `[${s.n}]` === part)
        if (source) return <button key={i} className="cite" onClick={() => go(source.target)} aria-label={`Source: ${source.title}`}>{part}</button>
        if (/^https?:/.test(part)) return <a key={i} href={part} target="_blank" rel="noreferrer">{part.replace(/^https?:\/\//, '')}</a>
        return part
      })}
      {(entry.busy || typing) && <span className="cursor" aria-hidden="true" />}
    </p>
  )
}

export default function Terminal({ log, run, go, autoFocus }: { log: Entry[]; run: (input: string) => void; go: Go; autoFocus?: boolean }) {
  const [value, setValue] = useState('')
  const [recall, setRecall] = useState(-1)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const busy = log.some((e) => e.busy)
  const latest = log.at(-1)
  const said = useTyped(latest?.kind === 'ask' ? latest.text : '', latest?.id ?? 0, Boolean(latest?.busy))
  const mood: Mood = said.typing || (latest?.busy && latest.text) ? 'speaking' : busy ? 'thinking' : value ? 'listening' : 'idle'
  const [greeting, setGreeting] = useState('Hello.')
  useEffect(() => {
    const hour = new Date().getHours()
    setGreeting(hour < 5 ? 'Hello.' : hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.')
  }, [])
  // Once the visitor scrolls, stop moving the page under them until the next question.
  const reading = useRef(0)
  const stay = () => { reading.current = latest?.id ?? 0 }

  useEffect(() => {
    // Follow new text, but never scroll past the start of the latest answer.
    const box = scroller.current
    if (latest && reading.current === latest.id) return
    const last = box?.querySelector<HTMLElement>('.entry:last-of-type')
    if (box && last) box.scrollTop = last.offsetTop - box.offsetTop - 8
  }, [log, latest, said.text])
  useEffect(() => {
    // Skip on touch screens, where focusing would throw the keyboard open.
    if (autoFocus && matchMedia('(hover: hover)').matches) input.current?.focus()
  }, [autoFocus])

  const submit = (text: string) => {
    if (!text.trim() || busy) return
    run(text.trim())
    setValue('')
    setRecall(-1)
  }
  const history = log.map((e) => e.input).reverse()

  return (
    <div className="term" onClick={(e) => e.target === scroller.current && input.current?.focus()}>
      <div className={`ai${log.length ? ' talking' : ''}`}>
        <Core mood={mood} />
        <div>
          <p className="mood" data-mood={mood}>{MOOD_LABEL[mood]}</p>
          {!log.length && <p className="hello">{greeting} I&apos;m the AI assistant here. Ask me anything about Hasibur&apos;s work, or pick a question to start.</p>}
        </div>
      </div>
      <div className="term-log" ref={scroller} onWheel={stay} onTouchMove={stay} role="log" aria-live="polite" aria-busy={busy || said.typing} tabIndex={0} aria-label="Conversation">
        {log.map((e) => {
          const now = e === latest && e.kind === 'ask' ? said : { text: e.text, typing: false }
          const cited = e.kind === 'ask' && !e.busy && !now.typing ? e.sources.filter((s) => e.text.includes(`[${s.n}]`)) : []
          return (
            <div key={e.id} className="entry">
              <p><span className="prompt">You: </span><strong>{e.input}</strong></p>
              {e.busy && !e.text ? <p className="dim"><span className="spinner" aria-hidden="true" /> Looking that up</p> : <Answer entry={e} {...now} go={go} />}
              {cited.length > 0 && (
                <p className="sources">
                  <span className="dim">Read more:</span>
                  {cited.map((s) => <button key={s.n} onClick={() => go(s.target)}>{s.title}</button>)}
                </p>
              )}
            </div>
          )
        })}
        {!log.length && (
          <div className="suggest">
            {SUGGESTIONS.map((s) => <button key={s} onClick={() => submit(s)}>{s}</button>)}
          </div>
        )}
        {log.length > 0 && !busy && !said.typing && <p className="again"><button className="link" onClick={() => submit('clear')}>Start over</button></p>}
      </div>
      <form className="term-input" onSubmit={(e) => { e.preventDefault(); submit(value) }}>
        <input
          ref={input}
          value={value}
          maxLength={500}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
            e.preventDefault()
            const next = Math.max(-1, Math.min(history.length - 1, recall + (e.key === 'ArrowUp' ? 1 : -1)))
            setRecall(next)
            setValue(history[next] ?? '')
          }}
          placeholder="Type your question here"
          aria-label="Your question"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <button type="submit" disabled={busy}>Ask</button>
      </form>
    </div>
  )
}
