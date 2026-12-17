import { connection } from 'next/server'
import Desktop from '@/components/Desktop'
import { repoOf } from '@/content/projects'
import { listProjects } from '@/lib/db'

export default async function Home() {
  await connection()
  // Send only what the interface shows; READMEs and source stay on the server.
  const items = listProjects().map(({ hidden, ...p }) => {
    const repo = repoOf(p)
    return { ...p, repo: repo && { url: repo.url, pushedAt: repo.pushedAt, files: repo.files } }
  })
  return <Desktop projects={items} />
}
