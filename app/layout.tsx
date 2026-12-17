import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/noto-sans'
import './globals.css'
import { profile } from '@/content/profile'

const description = `${profile.headline} Full-stack developer, AI and automation engineer.`

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: { default: 'Hasibur Rahman, full-stack and AI developer', template: '%s | Hasibur Rahman' },
  description,
  openGraph: { title: 'Hasibur Rahman, full-stack and AI developer', description, type: 'profile', images: ['/hasibur.webp'] },
}
export const viewport: Viewport = { themeColor: '#282828' }

// Runs before paint so a saved light theme never flashes dark, and the
// intro plays once per visit. Links straight to a project skip it. Motion is
// on for everyone until the visitor turns it off in the top bar.
const theme = `try{if(localStorage.theme==='light')document.documentElement.dataset.theme='light';if(localStorage.motion!=='off'){document.documentElement.dataset.motion='on';if(location.pathname==='/'&&!location.hash&&!sessionStorage.booted){sessionStorage.booted=1;document.documentElement.dataset.boot=1}}}catch{}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-motion="off" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
