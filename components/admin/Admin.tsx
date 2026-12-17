'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Settings, StoredProject } from '@/lib/db'
import type { Entry } from '@/lib/knowledge'
import css from './admin.module.css'

type ProviderView = { id: string; name: string; kind: 'openai' | 'anthropic'; baseUrl: string; model: string; enabled: boolean; keyHint: string; error: string | null; locked: boolean }
type State = { projects: StoredProject[]; entries: Entry[]; providers: ProviderView[]; settings: Settings; repos: string[]; facts: number }
/** Sends a change. Resolves to the new item's id, or null if it failed. */
type Save = (action: string, body: object, done: string) => Promise<string | null>
type PanelProps = { state: State; save: Save; setDirty: (d: boolean) => void }

const TABS = ['Projects', 'Knowledge', 'AI providers', 'Assistant'] as const

async function call<T>(action: string, body: object): Promise<T> {
  const res = await fetch(`/api/admin/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(json.error || 'The server did not respond. Try again.'), { status: res.status })
  return json
}
const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className={css.field}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}
function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={css.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  )
}

/** Form state that tells the panel when there is unsaved work. */
function useForm<T extends object>(initial: T, setDirty: (d: boolean) => void) {
  const [form, setForm] = useState(initial)
  useEffect(() => () => setDirty(false), [setDirty])
  const set = (patch: Partial<T>) => {
    setForm((f) => ({ ...f, ...patch }))
    setDirty(true)
  }
  return [form, set] as const
}

function Login({ onDone }: { onDone: (s: State) => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form className={`win main ${css.login}`} onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      setError('')
      try { onDone(await call<State>('login', { password })) } catch (err) { setError(message(err)) }
      setBusy(false)
    }}>
      <h1>Admin sign-in</h1>
      <Field label="Password"><input type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {error && <p className={css.error} role="alert">{error}</p>}
      <button className="btn solid" disabled={busy || !password}>{busy ? 'Signing in' : 'Sign in'}</button>
    </form>
  )
}

const blankProject: StoredProject = { slug: '', name: '', kind: '', summary: '', features: [], stack: [], hidden: false }

function ProjectForm({ project, state, save, setDirty, onSaved }: PanelProps & { project: StoredProject; onSaved: (id: string | null) => void }) {
  const [f, set] = useForm({ ...project, features: project.features.join('\n'), stack: project.stack.join(', '), repo: project.repo ?? '', live: project.live ?? '', note: project.note ?? '', facts: (project.facts ?? []).join('\n'), featured: project.featured ?? false }, setDirty)
  const notes = state.entries.filter((e) => e.project === project.slug).length
  return (
    <form className={css.form} onSubmit={async (e) => {
      e.preventDefault()
      const id = await save('save-project', { ...f, features: f.features.split('\n'), facts: f.facts.split('\n'), stack: f.stack.split(',') }, 'Project saved')
      if (id) onSaved(id)
    }}>
      <div className={css.pair}>
        <Field label="Name"><input required maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Type"><input maxLength={40} list="kinds" placeholder="AI" value={f.kind} onChange={(e) => set({ kind: e.target.value })} /></Field>
        <datalist id="kinds">{[...new Set(state.projects.map((p) => p.kind))].map((k) => <option key={k} value={k} />)}</datalist>
      </div>
      <Field label="Summary" hint="One or two plain sentences. Visitors see this first."><textarea required rows={3} maxLength={400} value={f.summary} onChange={(e) => set({ summary: e.target.value })} /></Field>
      <Field label="What it does" hint="One point per line."><textarea rows={8} value={f.features} onChange={(e) => set({ features: e.target.value })} /></Field>
      <Field label="Built with" hint="Separate with commas."><input value={f.stack} onChange={(e) => set({ stack: e.target.value })} /></Field>
      <div className={css.pair}>
        <Field label="GitHub repo" hint="Leave empty for work projects.">
          <select value={f.repo} onChange={(e) => set({ repo: e.target.value })}>
            <option value="">None, the code is private</option>
            {state.repos.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Live link"><input type="url" placeholder="https://" value={f.live} onChange={(e) => set({ live: e.target.value })} /></Field>
      </div>
      <Field label="Note" hint="Optional, shown in a highlighted box."><textarea rows={2} maxLength={600} value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>
      <Check label="Key project" hint="Highlights it and shows it on the home page. Use Move up to put it first." checked={f.featured} onChange={(featured) => set({ featured })} />
      {f.featured && <Field label="Key facts" hint="One per line, starting with the number. Three work best, for example: 7 user roles"><textarea rows={3} value={f.facts} onChange={(e) => set({ facts: e.target.value })} /></Field>}
      <Check label="Hide this project" hint="Removes it from the website and from the assistant's answers." checked={f.hidden} onChange={(hidden) => set({ hidden })} />
      <div className={css.actions}>
        <button className="btn solid">Save project</button>
        {project.slug && <>
          <button type="button" className="btn" onClick={() => save('move', { table: 'projects', id: project.slug, step: -1 }, 'Moved up')}>Move up</button>
          <button type="button" className="btn" onClick={() => save('move', { table: 'projects', id: project.slug, step: 1 }, 'Moved down')}>Move down</button>
          <button type="button" className={`btn ${css.danger}`} onClick={async () => {
            if (!confirm(`Delete "${project.name}"${notes ? ` and its ${notes} knowledge notes` : ''}? This can't be undone. To keep it off the site, hide it instead.`)) return
            if (await save('delete-project', { id: project.slug }, 'Project deleted')) onSaved(null)
          }}>Delete</button>
        </>}
      </div>
    </form>
  )
}

function Projects(props: PanelProps & { leave: () => boolean }) {
  const { state, leave } = props
  const [id, setId] = useState<string | null>(state.projects[0]?.slug ?? null)
  const project = state.projects.find((p) => p.slug === id)
  return (
    <div className={css.split}>
      <div className={css.list}>
        <button className="btn solid" onClick={() => leave() && setId('')}>New project</button>
        <ul>
          {state.projects.map((p) => (
            <li key={p.slug}><button aria-current={p.slug === id || undefined} onClick={() => leave() && setId(p.slug)}>{p.name}<small>{p.hidden ? 'hidden' : p.repo ? 'GitHub' : 'work'}</small></button></li>
          ))}
        </ul>
      </div>
      <div className={css.editor}>
        {project || id === '' ? <ProjectForm key={id} {...props} project={project ?? blankProject} onSaved={setId} /> : <p className="dim">Choose a project to edit, or add a new one.</p>}
      </div>
    </div>
  )
}

const blankEntry: Entry = { id: '', title: '', body: '', project: null, target: 'about', raw: false, enabled: true }

function EntryForm({ entry, state, save, setDirty, onSaved }: PanelProps & { entry: Entry; onSaved: (id: string | null) => void }) {
  const [f, set] = useForm(entry, setDirty)
  return (
    <form className={css.form} onSubmit={async (e) => {
      e.preventDefault()
      const id = await save('save-entry', f, 'Note saved')
      if (id) onSaved(id)
    }}>
      <Field label="Title" hint="Use words people would ask with. Titles count more in search."><input required maxLength={160} value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="Text" hint="Anything here can be shown to visitors, so leave out private details."><textarea required rows={16} value={f.body} onChange={(e) => set({ body: e.target.value })} /></Field>
      <Field label="About which project">
        <select value={f.project ?? ''} onChange={(e) => set({ project: e.target.value || null })}>
          <option value="">General, not one project</option>
          {state.projects.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </select>
      </Field>
      <Check label="Background only" hint="For READMEs, code and long documents. The AI reads it, but it's never quoted word for word when no AI is connected." checked={f.raw} onChange={(raw) => set({ raw })} />
      <Check label="Use this in answers" checked={f.enabled} onChange={(enabled) => set({ enabled })} />
      <div className={css.actions}>
        <button className="btn solid">Save note</button>
        {entry.id && <button type="button" className={`btn ${css.danger}`} onClick={async () => {
          if (!confirm(`Delete "${entry.title}"? This can't be undone.`)) return
          if (await save('delete-entry', { id: entry.id }, 'Note deleted')) onSaved(null)
        }}>Delete</button>}
      </div>
    </form>
  )
}

function Knowledge(props: PanelProps & { leave: () => boolean; fail: (m: string) => void }) {
  const { state, save, leave, fail } = props
  const [id, setId] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const entry = state.entries.find((e) => e.id === id)
  const nameOf = (slug: string | null) => state.projects.find((p) => p.slug === slug)?.name ?? 'General'
  const shown = state.entries.filter((e) => `${e.title} ${nameOf(e.project)} ${e.body}`.toLowerCase().includes(filter.toLowerCase()))
  return (
    <div className={css.split}>
      <div className={css.list}>
        <div className={css.actions}>
          <button className="btn solid" onClick={() => leave() && setId('')}>New note</button>
          <button className="btn" onClick={() => picker.current?.click()}>Import files</button>
        </div>
        <input ref={picker} type="file" multiple accept=".md,.txt,.markdown" hidden onChange={async (e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (!files.length) return
          const tooBig = files.find((f) => f.size > 200_000)
          if (tooBig) return fail(`"${tooBig.name}" is too large. The limit is 200 KB for each file.`)
          const read = await Promise.all(files.map(async (f) => ({ title: f.name.replace(/\.[^.]+$/, ''), body: await f.text() })))
          await save('import-entries', { files: read }, `${read.length} ${read.length === 1 ? 'file' : 'files'} imported`)
        }} />
        <input type="search" placeholder="Filter notes" aria-label="Filter notes" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <ul>
          {shown.map((e) => (
            <li key={e.id}><button aria-current={e.id === id || undefined} onClick={() => leave() && setId(e.id)}>{e.title}<small>{e.enabled ? nameOf(e.project) : 'off'}</small></button></li>
          ))}
        </ul>
        {!shown.length && <p className="dim">No notes match.</p>}
      </div>
      <div className={css.editor}>
        {entry || id === '' ? <EntryForm key={id} {...props} entry={entry ?? blankEntry} onSaved={setId} /> : (
          <div className={css.intro}>
            <h3>What the assistant knows</h3>
            <p>It searches {state.facts} facts, made from these {state.entries.length} notes and your projects. Project details are added automatically, so you only need notes for anything extra.</p>
            <p>Changes work straight away. To import documents, save them as .md or .txt first.</p>
          </div>
        )}
      </div>
    </div>
  )
}

const PRESETS: { name: string; kind: 'openai' | 'anthropic'; baseUrl: string }[] = [
  { name: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1' },
  { name: 'Claude', kind: 'anthropic', baseUrl: 'https://api.anthropic.com' },
  { name: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1' },
  { name: 'Google Gemini', kind: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  { name: 'Groq', kind: 'openai', baseUrl: 'https://api.groq.com/openai/v1' },
  { name: 'DeepSeek', kind: 'openai', baseUrl: 'https://api.deepseek.com/v1' },
  { name: 'Mistral', kind: 'openai', baseUrl: 'https://api.mistral.ai/v1' },
  { name: 'Ollama on this machine', kind: 'openai', baseUrl: 'http://localhost:11434/v1' },
  { name: 'Other', kind: 'openai', baseUrl: '' },
]
const blankProvider: ProviderView = { id: '', ...PRESETS[0], model: '', enabled: true, keyHint: '', error: null, locked: false }

function ProviderForm({ provider, save, setDirty, onSaved }: PanelProps & { provider: ProviderView; onSaved: (id: string | null) => void }) {
  const [f, set] = useForm({ ...provider, key: '' }, setDirty)
  const [models, setModels] = useState<string[]>([])
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(provider.error ? { text: `Last problem: ${provider.error}`, bad: true } : null)
  const [busy, setBusy] = useState('')
  const query = async (what: string, fn: () => Promise<string>) => {
    setBusy(what)
    setStatus({ text: `${what}...` })
    try { setStatus({ text: await fn() }) } catch (err) { setStatus({ text: message(err), bad: true }) }
    setBusy('')
  }
  return (
    <form className={css.form} onSubmit={async (e) => {
      e.preventDefault()
      const id = await save('save-provider', f, 'Provider saved')
      if (id) onSaved(id)
    }}>
      {!provider.id && (
        <Field label="Service">
          <select value={PRESETS.find((p) => p.baseUrl === f.baseUrl)?.name ?? 'Other'} onChange={(e) => { set({ ...PRESETS.find((p) => p.name === e.target.value)!, model: '' }); setModels([]) }}>
            {PRESETS.map((p) => <option key={p.name}>{p.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="Name"><input required maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="API key" hint={provider.locked ? "The saved key can't be read any more. Enter it again." : provider.keyHint ? `Saved, ends in ${provider.keyHint}. Leave blank to keep it.` : 'Stored encrypted. Leave blank if the service needs no key.'}>
        <input type="password" autoComplete="off" value={f.key} onChange={(e) => set({ key: e.target.value })} />
      </Field>
      <div className={css.withButton}>
        <Field label="Model">
          <input list="models" placeholder={f.kind === 'anthropic' ? 'claude-opus-5-5' : 'Load models to see the choices'} value={f.model} onChange={(e) => set({ model: e.target.value })} />
        </Field>
        <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
        <button type="button" className="btn" disabled={!!busy} onClick={() => query('Loading models', async () => {
          const { models } = await call<{ models: string[] }>('models', f)
          setModels(models)
          return `${models.length} models found. Type in the Model box to search them.`
        })}>Load models</button>
      </div>
      <details className={css.more} open={!f.baseUrl || undefined}>
        <summary>Connection details</summary>
        <Field label="API address"><input type="url" required value={f.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} /></Field>
        <Field label="Format">
          <select value={f.kind} onChange={(e) => set({ kind: e.target.value as ProviderView['kind'] })}>
            <option value="openai">OpenAI-compatible</option>
            <option value="anthropic">Claude (Anthropic)</option>
          </select>
        </Field>
      </details>
      <Check label="Use this provider" checked={f.enabled} onChange={(enabled) => set({ enabled })} />
      <div className={css.actions}>
        <button className="btn solid">Save provider</button>
        {provider.id && <>
          <button type="button" className="btn" disabled={!!busy} onClick={() => query('Testing', async () => {
            const r = await call<{ reply: string; ms: number }>('test', { id: provider.id })
            return `Working. Replied in ${(r.ms / 1000).toFixed(1)} s: ${r.reply}`
          })}>Test saved provider</button>
          <button type="button" className="btn" onClick={() => save('move', { table: 'providers', id: provider.id, step: -1 }, 'Moved up')}>Move up</button>
          <button type="button" className="btn" onClick={() => save('move', { table: 'providers', id: provider.id, step: 1 }, 'Moved down')}>Move down</button>
          <button type="button" className={`btn ${css.danger}`} onClick={async () => {
            if (!confirm(`Delete "${provider.name}" and its API key?`)) return
            if (await save('delete-provider', { id: provider.id }, 'Provider deleted')) onSaved(null)
          }}>Delete</button>
        </>}
      </div>
      {status && <p role="status" className={status.bad ? css.error : css.good}>{status.text}</p>}
    </form>
  )
}

function Providers(props: PanelProps & { leave: () => boolean }) {
  const { state, leave } = props
  const [id, setId] = useState<string | null>(state.providers[0]?.id ?? '')
  const provider = state.providers.find((p) => p.id === id)
  return (
    <div className={css.split}>
      <div className={css.list}>
        <button className="btn solid" onClick={() => leave() && setId('')}>Add provider</button>
        <ul>
          {state.providers.map((p, i) => (
            <li key={p.id}><button aria-current={p.id === id || undefined} onClick={() => leave() && setId(p.id)}>{i + 1}. {p.name}<small>{!p.enabled ? 'off' : p.error || p.locked ? 'problem' : p.model}</small></button></li>
          ))}
        </ul>
        <p className="dim">{state.providers.length ? 'The assistant uses the first one that works, from top to bottom.' : 'Until you add one, the assistant only quotes your notes.'}</p>
      </div>
      <div className={css.editor}>
        {provider || id === '' ? <ProviderForm key={id} {...props} provider={provider ?? blankProvider} onSaved={setId} /> : <p className="dim">Choose a provider to edit, or add one.</p>}
      </div>
    </div>
  )
}

function Assistant({ state, save, setDirty }: PanelProps) {
  const [f, set] = useForm(state.settings, setDirty)
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<{ hits?: { id: string; title: string; text: string }[]; error?: string }>({})
  return (
    <div className={css.halves}>
      <form className={css.form} onSubmit={(e) => { e.preventDefault(); void save('save-settings', f, 'Settings saved') }}>
        <h3>Settings</h3>
        <Field label="Extra instructions" hint="For example: mention that I'm open to remote work."><textarea rows={5} maxLength={3000} value={f.instructions} onChange={(e) => set({ instructions: e.target.value })} /></Field>
        <Field label="AI answers per day" hint="For all visitors together, to keep costs down. After that, the assistant quotes your notes."><input type="number" min={0} max={100000} value={f.dailyLimit} onChange={(e) => set({ dailyLimit: Number(e.target.value) })} /></Field>
        <Field label="Search by meaning" hint="Finds notes even when the question uses different words. Needs a provider that offers embeddings.">
          <select value={f.embedProvider} onChange={(e) => set({ embedProvider: e.target.value })}>
            <option value="">Off, match words only</option>
            {state.providers.filter((p) => p.kind === 'openai').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        {f.embedProvider && <Field label="Embedding model"><input required value={f.embedModel} onChange={(e) => set({ embedModel: e.target.value })} /></Field>}
        <div className={css.actions}><button className="btn solid">Save settings</button></div>
      </form>
      <form className={css.form} onSubmit={async (e) => {
        e.preventDefault()
        try { setResult(await call('search', { question })) } catch (err) { setResult({ error: message(err) }) }
      }}>
        <h3>Check what it finds</h3>
        <div className={css.withButton}>
          <Field label="Question" hint="Shows the notes the assistant would read, best match first."><input required maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
          <button className="btn">Search</button>
        </div>
        {result.error && <p className={css.error} role="alert">{result.error}</p>}
        {result.hits?.length === 0 && <p>Nothing matches. Add a note that covers this question.</p>}
        <ol className={css.hits}>{result.hits?.map((h) => <li key={h.id}><strong>{h.title}</strong><p>{h.text}</p></li>)}</ol>
      </form>
    </div>
  )
}

export default function Admin() {
  const [state, setState] = useState<State | null>(null)
  const [view, setView] = useState<'loading' | 'login' | 'setup' | 'ready' | 'down'>('loading')
  const [tab, setTab] = useState<(typeof TABS)[number]>('Projects')
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null)
  const dirty = useRef(false)
  const setDirty = useCallback((d: boolean) => { dirty.current = d }, [])
  const leave = () => !dirty.current || confirm('You have unsaved changes. Leave without saving?')

  useEffect(() => {
    fetch('/api/admin/state').then(async (res) => {
      if (res.ok) { setState(await res.json()); setView('ready') } else setView(res.status === 401 ? 'login' : res.status === 503 ? 'setup' : 'down')
    }).catch(() => setView('down'))
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault() }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [])
  useEffect(() => {
    if (!toast || toast.bad) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const save = useCallback<Save>(async (action, body, done) => {
    try {
      const next = await call<State & { result?: { id?: string } }>(action, body)
      // Reordering shouldn't hide the fact that the form still has unsaved edits.
      if (action !== 'move' && action !== 'import-entries') dirty.current = false
      setState(next)
      setToast({ text: done })
      return next.result?.id ?? 'done'
    } catch (err) {
      setToast({ text: message(err), bad: true })
      // Keep the form on screen, so signing in again in another tab saves the work.
      return null
    }
  }, [])

  if (view !== 'ready' || !state) {
    return (
      <main className={css.center}>
        {view === 'login' && <Login onDone={(s) => { setState(s); setView('ready') }} />}
        {view === 'setup' && <div className={`win main ${css.login}`}><h1>Set an admin password</h1><p>Add <code>ADMIN_PASSWORD</code> to <code>.env.local</code>, or to your server's environment variables, using at least 10 characters. Then restart the site.</p></div>}
        {view === 'down' && <p>The admin panel didn't load. Refresh the page to try again.</p>}
      </main>
    )
  }
  const props = { state, save, setDirty }
  return (
    <div className={css.page}>
      <header className={`bar ${css.top}`}>
        <nav aria-label="Admin sections">
          {TABS.map((t) => <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => t !== tab && leave() && setTab(t)}>{t}</button>)}
        </nav>
        <div className="tray">
          <a href="/" target="_blank">View website</a>
          <button onClick={async () => { if (!leave()) return; await call('logout', {}).catch(() => {}); dirty.current = false; location.reload() }}>Sign out</button>
        </div>
      </header>
      <main className={css.main}>
        {tab === 'Projects' && <Projects {...props} leave={leave} />}
        {tab === 'Knowledge' && <Knowledge {...props} leave={leave} fail={(text) => setToast({ text, bad: true })} />}
        {tab === 'AI providers' && <Providers {...props} leave={leave} />}
        {tab === 'Assistant' && <Assistant {...props} />}
      </main>
      <div aria-live="polite">
        {toast && <div className={`${css.toast} ${toast.bad ? css.bad : ''}`}>{toast.text}{toast.bad && <button onClick={() => setToast(null)}>Close</button>}</div>}
      </div>
    </div>
  )
}
