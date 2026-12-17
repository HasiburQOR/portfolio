import type { Project } from '@/content/projects'
import type { Source } from '@/lib/events'

export type Item = Omit<Project, 'repo'> & { repo?: { url: string; pushedAt: string; files: string[] } }

export const WORKSPACES = ['home', 'projects', 'about', 'ask', 'contact'] as const
export const LABELS: Record<(typeof WORKSPACES)[number], string> = {
  home: 'Home', projects: 'Projects', about: 'About me', ask: 'Ask AI', contact: 'Contact',
}
export type Workspace = (typeof WORKSPACES)[number]

export type Entry = {
  id: number
  input: string
  /** "ask" entries go to the assistant and become chat history. */
  kind: 'command' | 'ask'
  text: string
  sources: Source[]
  quoted?: boolean
  busy?: boolean
  failed?: boolean
}
/** Opens a workspace ("about") or a project ("projects/dotfiles"). */
export type Go = (target: string) => void
