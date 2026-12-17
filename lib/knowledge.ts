import { profile } from '@/content/profile'
import { notes } from '@/content/notes'
import { repoOf, repos, type Project } from '@/content/projects'

/** One searchable fact. Built from projects and knowledge entries, never edited directly. */
export type Chunk = {
  id: string
  title: string
  text: string
  /** Where a citation opens: a workspace ("about") or "projects/<slug>". */
  target: string
  /** Background material helps the model, but reads badly when quoted as an answer. */
  raw: boolean
}

/** An editable note in the knowledge base. */
export type Entry = {
  id: string
  title: string
  body: string
  project: string | null
  target: string
  raw: boolean
  enabled: boolean
}

const list = (items: string[]) => items.map((i) => `- ${i}`).join('\n')

function split(text: string, size: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const block of text.split(/\n{2,}/)) {
    for (let at = 0; at < block.length; at += size) {
      const piece = block.slice(at, at + size)
      if (cur && cur.length + piece.length > size) {
        out.push(cur)
        cur = ''
      }
      cur += (cur ? '\n\n' : '') + piece
    }
  }
  if (cur) out.push(cur)
  return out
}

/** The starting knowledge base, written to the database on first run. */
export function seedEntries(projects: Project[]): Entry[] {
  const all: Entry[] = []
  const add = (id: string, title: string, body: string, target = 'about', project: string | null = null, raw = false) =>
    all.push({ id, title, body, target, project, raw, enabled: true })
  const { job } = profile

  add('about', 'About Hasibur', `${profile.name} is a full-stack developer, AI and automation engineer, and Linux server admin. In under five months at Binomar Group, Hasibur designed, built and launched 14 business apps and automation bots alone, from written specification to live server. That covers database design, backend, frontend, AI, deployment and support.`)
  add('experience', 'Work experience', `Work experience: ${job.title} at ${job.company}, ${job.from} to ${job.to}. ${job.note}.\n${list(job.points.map(([k, v]) => `${k}: ${v}`))}`)
  add('contact', 'Contact', `Contact or hire Hasibur by email at ${profile.email}, or on GitHub at ${profile.github}. Live work is listed at ${profile.live}.`, 'contact')
  add('languages', 'Spoken languages', `Languages Hasibur speaks: ${profile.languages.join(', ')}.`)
  add('hobbies', 'Hobbies and interests', 'Hobbies, interests and free time: Hasibur is a tech enthusiast who loves gaming, movies and anime. Hasibur plays mostly shooter games and used to play them competitively. A favourite hobby project is making game consoles with the ESP32 chip.')
  add('skills', 'Skills', `Skills and tech stack:\n${list(Object.entries(profile.skills).map(([k, v]) => `${k}: ${v.join(', ')}`))}`)
  add('pipeline', 'How Hasibur ships software', `CI/CD workflow and process, from idea to production:\n${list(profile.pipeline.map(([k, v]) => `${k}: ${v}`))}`)
  add('server', 'Office server', 'Linux server administration: Hasibur built and configured an on-premise office server PC. It runs Nextcloud as the private cloud for file storage and sharing, and hosts the automation bots around the clock, so company files stay in-house with no paid cloud server.', 'projects/office-server', 'office-server')
  add('strengths', 'Working style', 'Working style and strengths: owns products end to end, from requirements to support. Writes PRDs, SRS and architecture documents before code. Builds in audit logs, role-based access, backups and tests. Learned Go, Three.js, RAG and server administration to meet business needs.')
  add('site', 'This website and bot', 'This portfolio website is modelled on the Hyprland and Gruvbox desktop in the dotfiles repo. Its assistant uses retrieval-augmented generation: it searches a knowledge base about Hasibur and these projects, then answers with links to its sources. It is built with Next.js, React and TypeScript.')

  for (const p of projects) {
    const target = `projects/${p.slug}`
    if (notes[p.slug]) add(`how-${p.slug}`, `${p.name} in detail`, notes[p.slug], target, p.slug)
    const repo = repoOf(p)
    if (!repo) continue
    if (repo.readme.length > 80) add(`readme-${p.slug}`, `${p.name} README`, repo.readme, target, p.slug, true)
    for (const [path, code] of Object.entries(repo.source)) if (code) add(`source-${p.slug}-${path}`, `${p.name} ${path}`, code, target, p.slug, true)
  }
  return all
}

/** Everything the assistant can search: entries, plus facts generated from the projects. */
export function buildChunks(projects: Project[], entries: Entry[]): Chunk[] {
  const all: Chunk[] = []
  const slugs = new Set(projects.map((p) => p.slug))
  for (const e of entries) {
    // A hidden project takes its notes out of the assistant too.
    if (!e.enabled || (e.project && !slugs.has(e.project))) continue
    const target = e.project ? `projects/${e.project}` : e.target
    split(e.body, 1500).forEach((text, i) => all.push({ id: i ? `${e.id}#${i}` : e.id, title: e.title, text, target, raw: e.raw }))
  }
  const add = (id: string, title: string, text: string, target: string) => all.push({ id, title, text, target, raw: false })

  const summaries = (ps: Project[]) => list(ps.map((p) => `${p.name}: ${p.summary}`))
  const pub = projects.filter((p) => p.repo)
  const work = projects.filter((p) => !p.repo)
  const key = projects.filter((p) => p.featured)
  if (key.length) add('list-key', 'Key projects', `Key projects, the best and most important ones from the CV:\n${summaries(key)}`, 'projects')
  if (pub.length) add('list-github', 'GitHub projects', `Public GitHub repos and open source projects:\n${summaries(pub)}`, 'projects')
  if (work.length) add('list-work', 'Work projects', `Work projects and case studies. Their source code is not public:\n${summaries(work)}`, 'projects')

  // One card per technology, so "which projects use Go?" has a direct answer.
  const byTech = new Map<string, string[]>()
  for (const p of projects) for (const t of p.stack) byTech.set(t, [...(byTech.get(t) ?? []), p.name])
  for (const [tech, names] of byTech) if (names.length > 1) add(`tech-${tech}`, `${tech} projects`, `Projects that use ${tech}: ${names.join(', ')}.`, 'projects')

  for (const p of projects) {
    const url = repos.find((r) => r.name === p.repo)?.url
    const lines = [
      `${p.name} (${p.kind}): ${p.summary}`,
      p.facts?.length ? `Key facts: ${p.facts.join('; ')}.` : '',
      list(p.features),
      p.stack.length ? `Built with ${p.stack.join(', ')}.` : '',
      p.note ?? '',
      url ? `Source code: ${url}` : 'The source code is not public.',
      p.live ? `Live at ${p.live}` : '',
    ]
    add(`p-${p.slug}`, p.name, lines.filter(Boolean).join('\n'), `projects/${p.slug}`)
  }
  return all
}
