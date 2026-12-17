import type { Metadata } from 'next'
import { connection } from 'next/server'
import { profile } from '@/content/profile'
import { isPublic, repoOf, type Project } from '@/content/projects'
import { listProjects } from '@/lib/db'
import css from './plain.module.css'

export const metadata: Metadata = { title: 'Simple view', description: 'Experience, skills and projects on one printable page.' }

function List({ items }: { items: Project[] }) {
  return items.map((p) => {
    const url = repoOf(p)?.url ?? p.live
    return (
      <article key={p.slug} className={css.project}>
        <h3>{url ? <a href={url}>{p.name}</a> : p.name}</h3>
        <p>{p.summary}</p>
        <p className={css.meta}>{p.stack.join(', ')}</p>
      </article>
    )
  })
}

export default async function Plain() {
  await connection()
  const projects = listProjects()
  const { job } = profile
  return (
    <div className={css.page}>
      <a className={css.back} href="/">Back to the full website</a>
      <header className={css.header}>
        <div>
          <h1>{profile.name}</h1>
          <p>{profile.roles.join(', ')}</p>
          <p><a href={`mailto:${profile.email}`}>{profile.email}</a><br /><a href={profile.github}>github.com/HasiburQOR</a></p>
        </div>
        <img src="/hasibur.webp" width={480} height={600} alt="Portrait of Hasibur Rahman" />
      </header>
      <main>
        <p className={css.lead}>{profile.headline} {profile.intro}</p>
        <section>
          <h2>Experience</h2>
          <h3>{job.title}, {job.company}</h3>
          <p className={css.meta}>{job.from} to {job.to}</p>
          <ul>{job.points.map(([k, v]) => <li key={k}><strong>{k}.</strong> {v}</li>)}</ul>
        </section>
        <section>
          <h2>Key projects</h2>
          <div className={css.grid}><List items={projects.filter((p) => p.featured)} /></div>
        </section>
        <section>
          <h2>GitHub projects</h2>
          <div className={css.grid}><List items={projects.filter((p) => isPublic(p) && !p.featured)} /></div>
        </section>
        <section>
          <h2>More work projects</h2>
          <p className={css.meta}>Their source code is not public.</p>
          <div className={css.grid}><List items={projects.filter((p) => !isPublic(p) && !p.featured)} /></div>
        </section>
        <section>
          <h2>Skills</h2>
          <dl>{Object.entries(profile.skills).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.join(', ')}</dd></div>)}</dl>
        </section>
        <section>
          <h2>Languages</h2>
          <p>{profile.languages.join(', ')}</p>
        </section>
        <section>
          <h2>Outside work</h2>
          <dl>{profile.interests.map(([k, v]) => <div key={k}><dt>{k[0].toUpperCase() + k.slice(1)}</dt><dd>{v}</dd></div>)}</dl>
        </section>
      </main>
    </div>
  )
}
