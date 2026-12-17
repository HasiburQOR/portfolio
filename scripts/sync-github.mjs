// Pulls public repo facts, READMEs and chosen source files into content/github.json.
// Run with: npm run sync   (set GITHUB_TOKEN to raise GitHub's hourly limit)
import { writeFile } from 'node:fs/promises'

const USER = 'HasiburQOR'
// Source files the bot may read, so it can explain how a project works.
const SOURCES = {
  'omnichat-bot': ['app/llm.py', 'app/tools.py', 'app/memory.py'],
  discord_spam_detection_bot: ['dis_bot.py'],
  'saas-messenger-bot': ['main.py', 'models.py'],
}
const headers = { 'User-Agent': 'portfolio-sync', Accept: 'application/vnd.github+json' }
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`

async function api(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers })
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`)
  return res.json()
}
async function raw(repo, branch, path) {
  const res = await fetch(`https://raw.githubusercontent.com/${USER}/${repo}/${branch}/${path}`)
  if (res.status === 404) return ''
  if (!res.ok) throw new Error(`raw ${res.status} for ${repo}/${path}`)
  return res.text()
}
const JUNK = /(^|\/)(node_modules|\.?venv|site-packages|__pycache__|forensics|\.git)(\/|$)|\.(pyc|tgz)$/

const out = []
for (const r of await api(`/users/${USER}/repos?per_page=100&sort=pushed`)) {
  if (r.fork || r.private) continue
  const branch = r.default_branch
  const tree = r.size ? await api(`/repos/${USER}/${r.name}/git/trees/${branch}?recursive=1`) : { tree: [] }
  const files = tree.tree.filter((f) => f.type === 'blob' && !JUNK.test(f.path)).map((f) => f.path)
  const source = {}
  for (const path of SOURCES[r.name] ?? []) {
    const text = await raw(r.name, branch, path)
    // Commented-out code is noise for search, so drop it.
    source[path] = text.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join('\n').trim()
  }
  out.push({
    name: r.name, url: r.html_url, description: r.description ?? '', language: r.language,
    stars: r.stargazers_count, pushedAt: r.pushed_at.slice(0, 10), files: files.slice(0, 60),
    readme: files.includes('README.md') ? (await raw(r.name, branch, 'README.md')).trim() : '', source,
  })
  console.log('synced', r.name)
}
await writeFile(new URL('../content/github.json', import.meta.url), JSON.stringify(out, null, 2) + '\n')
