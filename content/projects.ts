import github from './github.json'

export type Repo = {
  name: string
  url: string
  description: string
  language: string | null
  stars: number
  pushedAt: string
  files: string[]
  readme: string
  source: Record<string, string>
}
export type Project = {
  slug: string
  name: string
  kind: string
  summary: string
  features: string[]
  stack: string[]
  repo?: string
  live?: string
  note?: string
  /** A key project: listed first and highlighted. */
  featured?: boolean
  /** Short facts shown beside a key project. Each starts with its number: "7 user roles". */
  facts?: string[]
}

// Repos listed here stay off the site and out of the bot.
export const HIDDEN_REPOS = ['Image_forensics']

export const repos = (github as unknown as Repo[]).filter((r) => !HIDDEN_REPOS.includes(r.name))
export const repoOf = (p: Project) => repos.find((r) => r.name === p.repo)

const curated: Project[] = [
  {
    slug: 'whatsapp-number-checker', name: 'WhatsApp Number Checker', kind: 'Automation', repo: 'WhatsApp_bot_for_number_data_collect',
    summary: 'Checks every phone number in an Excel file for a WhatsApp account and writes the results back.',
    features: [
      'Full mode also reads business name, email, website, Facebook, Instagram and LinkedIn',
      'Human-like pacing: curved mouse paths, random delays, breaks and cooldowns',
      'Multiple saved WhatsApp accounts, with progress saved every 5 rows',
      'Source recovered from an old compiled .exe, then fixed and rebuilt',
      'Builds into a Windows .exe with the browser bundled',
    ],
    stack: ['Python', 'Playwright', 'openpyxl', 'PyInstaller'],
  },
  {
    slug: 'omnichat-bot', name: 'omnichat-bot', kind: 'AI', repo: 'omnichat-bot',
    summary: 'A Facebook Messenger assistant for a travel agency that looks up real tour packages instead of guessing.',
    features: [
      'The LLM is told to call a search tool before answering about packages, destinations or prices',
      'Fuzzy matching, so misspelled destinations still find results',
      'Booking status lookup, and escalation to a human when the bot is unsure',
      'Short-term memory of the last 10 messages for each customer',
      'Replies in the language the customer used, Bangla or English',
    ],
    stack: ['Python', 'FastAPI', 'OpenRouter', 'Meta Graph API'],
    note: 'An early public prototype that runs on sample data. The production system is the Omnichannel Chatbot case study.',
  },
  {
    slug: 'discord-spam-bot', name: 'Discord Anti-Scam Bot', kind: 'Bot', repo: 'discord_spam_detection_bot',
    summary: 'Protects a Discord community by deleting scam messages and removing the accounts that post them.',
    features: [
      'Catches the common hacked-account scam: an @everyone ping with an image',
      'Matches scam wording patterns, shortened links and lookalike Discord domains',
      'Flags mass mentions, and 4 or more messages within 6 seconds',
      'Skips moderators and writes every kick to a mod-logs channel',
    ],
    stack: ['Python', 'discord.py', 'Docker'],
  },
  {
    slug: 'saas-messenger-bot', name: 'saas-messenger-bot', kind: 'AI', repo: 'saas-messenger-bot',
    summary: 'A business lists its products, and an AI answers customers on Messenger using that list. An early prototype.',
    features: [
      'Product list stored in PostgreSQL and passed to the model as its only source',
      'Told to say it does not know, and suggest human support, when the answer is not in the list',
      'Sends replies through the Facebook Graph API',
      'App and database run together with Docker Compose',
    ],
    stack: ['Python', 'FastAPI', 'PostgreSQL', 'SQLAlchemy', 'OpenRouter', 'Docker'],
    note: 'A prototype built around a single test user.',
  },
  {
    slug: 'dotfiles', name: 'dotfiles', kind: 'Linux', repo: 'dotfiles',
    summary: 'The setup files for my own Linux computer. This website is designed to look like it.',
    features: [
      'Install script for setting up a fresh Fedora machine',
      'keyfind, an fzf search over every keybinding',
      'Waybar modules for network speed, a timer and a power menu',
    ],
    stack: ['Bash', 'Hyprland', 'Waybar', 'Rofi', 'Kitty'],
  },
  {
    slug: 'traffic-prediction', name: 'TrafficPrediction', kind: 'Data', repo: 'TrafficPrediction',
    summary: 'Predicts how busy traffic will be from the weather, temperature, day and area.',
    features: ['Uses a linear regression model in a Jupyter notebook', 'Encodes the text columns as categories', '80/20 train and test split, scored with R² and mean squared error'],
    stack: ['Python', 'pandas', 'scikit-learn', 'Jupyter'],
  },
  {
    slug: 'kitty-config', name: 'kitty-config', kind: 'Linux', repo: 'kitty-config',
    summary: 'The colours, font and shortcuts I use in my command-line window.',
    features: ['Amber-on-black palette with JetBrains Mono', 'Restore guide for a fresh Fedora install'],
    stack: ['Kitty', 'Linux'],
  },
  {
    slug: 'omnichannel-chatbot', name: 'Omnichannel Chatbot', kind: 'AI',
    summary: 'Answers customers on Instagram, Messenger, WhatsApp and websites from one place, using each company\'s own knowledge.',
    features: [
      'RAG answers: the AI looks up the right company information before it answers each question',
      'Staff can take over any chat, reply live and hand it back to the bot',
      'One system serves many companies, each with its own channels, knowledge, rules and team',
      'Collects the customer details each company chooses and sends them to its own system',
      'Remembers returning customers',
      'Desktop notifications when a customer writes or needs a person',
      'Managers can switch to a different AI provider from the dashboard',
      'The live inbox can be placed inside another admin panel',
      'Chats and customer details export to CSV or Excel',
      'Technical: RAG with pgvector embeddings, and webhooks queued in Celery',
    ],
    facts: ['4 chat channels, one inbox', '50 messages remembered per chat', '302 automated tests'],
    stack: ['RAG', 'Python', 'Django', 'htmx', 'PostgreSQL', 'pgvector', 'Celery', 'Redis', 'Docker'],
  },
  {
    slug: 'textile-erp', name: 'Textile Sourcing ERP', kind: 'Platform',
    summary: 'Runs a full textile supply chain in 13 modules, with a portal where buyers follow their own orders and invoices.',
    features: [
      'Covers sourcing trips, quality control, warehouse, packing, invoicing, ledger and expenses',
      'Buyer wallet: money paid up front, with every cost taken off automatically in both currencies',
      'QR codes and barcodes on products open the right item on a phone',
      'Works out cartons and CBM from size ratios, checked against a real 158-carton packing list',
      'Multi-currency rates, partial payments, outstanding balances, invoice approval and voids',
      '7 roles with strict isolation between buyers, plus a full audit log',
      'Invoices as PDF or Excel, in English or Georgian',
      'Products move through quality control, warehouse and final check in a fixed order',
    ],
    facts: ['13 modules', '7 user roles', '291 automated tests'],
    stack: ['Python', 'Django', 'PostgreSQL', 'React', 'TypeScript', 'TanStack Query', 'Zustand', 'Tailwind', 'pytest', 'Docker'],
  },
  {
    slug: 'whatsapp-auto-reply', name: 'WhatsApp Auto-Reply Bot', kind: 'AI',
    summary: 'An AI replies on WhatsApp while a whole team shares the same number, including voice and video calls from the browser.',
    features: [
      'Keyword rules run first, then an LLM, with automatic fallback across AI providers',
      'Staff can answer or start voice and video calls from the dashboard',
      'Detects bookings, complaints or a request for a person in English, Bangla and Banglish, then pauses the bot',
      'Ranks the questions it could not answer, with one click to add them to its knowledge',
      'Voice notes, files, missed calls and abusive messages always go to a person',
      'Learns from PDF, Word, CSV, text and Markdown files, with a preview before saving',
      'Each user gets an isolated bot, WhatsApp session and database',
      'Office hours, daily limits and human-like delays; if anything is uncertain, the bot stays silent',
    ],
    facts: ['3 languages understood', '5 file types it learns from', '196 automated tests'],
    stack: ['Python', 'FastAPI', 'Playwright', 'WebSocket', 'SQLite', 'Docker'],
  },
  {
    slug: 'surfing-online-isp', name: 'Surfing Online ISP Portal', kind: 'Platform',
    summary: 'Website, customer support portal and back office for an internet provider.',
    features: [
      'Packages, offers, page text and a coverage map, all edited from the admin panel',
      'Takes connection requests from the website and from the AI chatbot, and shows the chatbot inbox inside the panel',
      'Support tickets with priorities, private staff notes and a full history; customers can reopen one within 7 days',
      'Routers and tools tracked by serial or MAC, cables by quantity',
      'Cost calendar for cash, bank, bKash and Nagad, with bill collection, salaries and profit reports',
      'Activity log, login lockout and secure cookies',
    ],
    facts: ['3 systems in one', '4 admin roles', '4 kinds of money account'],
    stack: ['TypeScript', 'Next.js', 'React', 'Prisma', 'SQLite', 'Tailwind', 'shadcn/ui', 'Docker'],
  },
  {
    slug: 'cold-email-platform', name: 'Cold Email Outreach', kind: 'Automation',
    summary: 'A campaign tool with a visual sequence builder that follows up in the same thread and stops when someone replies.',
    features: [
      'Campaigns built as connected cards with yes/no branches',
      'Detects opens, clicks, replies, out-of-office messages and bounces',
      'Contacts from CSV or synced Google Sheets, in nested folders and tags',
      'Several Gmail mailboxes per user, connected with Google sign-in or an encrypted app password',
      'Daily limits, sending hours and random gaps for each mailbox',
      'Private data for each user, with a company-wide bounce list',
    ],
    facts: ['5 signals tracked per email', '2 ways to connect Gmail', '496 automated tests'],
    stack: ['Python', 'Django', 'PostgreSQL', 'IMAP / SMTP', 'Google Sheets', 'Docker'],
  },
  {
    slug: 'binomar-3d', name: 'Binomar Group 3D Website', kind: 'Web', live: 'https://www.binomargroup.com',
    summary: 'A 3D mountain village where every company is a building you can fly into.',
    features: [
      'Click a building and the camera dives inside',
      'Night sky with the Milky Way, aurora and meteors, plus a day mode',
      'Add a company to one data file and a new building appears on the map',
      'Headquarters buildings modelled in Blender for this site',
      'Draws a lighter or fuller scene to suit each device, including phones',
      'No build step, so it runs on simple static hosting',
    ],
    stack: ['JavaScript', 'Three.js', 'Blender', 'Node.js', 'Docker'],
  },
  {
    slug: 'hr-crm', name: 'HR CRM', kind: 'Platform',
    summary: 'Attendance, payroll, leave, tasks, expenses, purchase requests and equipment for a whole office.',
    features: [
      'Check-in on the server clock, with missed deadlines locked until an admin unlocks them',
      'Payroll, and leave approvals with supporting documents',
      'Equipment records showing who holds what, with bulk Excel upload and low-stock alerts',
      'Expenses in 17 categories with receipts, approval and Excel import',
      'Custom roles with permissions for each module and action',
      'Excel reports for every area, backups with restore, and an audit trail',
    ],
    stack: ['Python', 'FastAPI', 'SQLAlchemy', 'PostgreSQL', 'React', 'TypeScript', 'shadcn/ui', 'Nginx', 'Docker'],
  },
  {
    slug: 'traveldoor-connect', name: 'TravelDoor Connect', kind: 'Platform',
    summary: 'Business event booking where visitors reserve meeting times without creating an account.',
    features: [
      'Creates a whole day of meeting slots at once, with breaks and gaps',
      'Private links to reschedule or cancel, and no double bookings',
      'Emails in the visitor\'s own time zone, with a calendar invite',
      'Online meetings get a join page with a countdown',
      'Reminders with retries, in-app alerts and an audit trail',
      'Built to a written SRS and BRD, with about 280 automated tests',
    ],
    stack: ['Python', 'Django', 'htmx', 'PostgreSQL', 'SMTP', 'Docker'],
  },
  {
    slug: 'email-finder', name: 'Email Finder', kind: 'Automation',
    summary: 'A desktop app that finds a company contact address and checks that its mail server is live.',
    features: [
      'Searches the company website, then Google, then the exact company name',
      'Verifies by company name, phone number, city, country and domain',
      'Keeps unverified guesses separate from verified emails',
      'Runs browser tabs in parallel, and slows itself down if Google shows a CAPTCHA',
      'A Windows app with the browser included, so there is nothing to install',
      'The original spreadsheet is never changed, and a stopped run carries on where it left off',
    ],
    facts: ['3 search steps for each company', '8 browser tabs at once, at most', '0 changes to the original file'],
    stack: ['Python', 'Playwright', 'DNS / MX', 'openpyxl', 'PyInstaller'],
  },
  {
    slug: 'telegram-checker', name: 'Telegram Number Checker', kind: 'Automation',
    summary: 'Checks which phone numbers in a list are on Telegram, using its official service.',
    features: [
      'Reads name, username and bio for every number found',
      'For business accounts, also address, opening hours and linked channel',
      'Handles rate limits and removes its temporary contacts',
    ],
    stack: ['Python', 'Telethon', 'asyncio', 'openpyxl', 'PyInstaller'],
  },
  {
    slug: 'apps-dashboard', name: 'Group Apps Dashboard', kind: 'Web', live: 'https://dashboard.binomargroup.com',
    summary: 'One public page that lists every company app, bot and tool.',
    features: [
      'Tutorial videos and contact people for each app',
      'Ships as a single Go binary with everything built in',
      'Site icons fetched automatically, with custom thumbnails',
      'Several admins with password reset and first-login setup',
    ],
    stack: ['Go', 'htmx'],
  },
  {
    slug: 'url-shortener', name: 'go.traveldoor.ge', kind: 'Web',
    summary: 'Makes short company-branded links and counts every click.',
    features: ['Password-protected admin to create, copy and delete links', 'Health check and single-binary deployment'],
    stack: ['Go', 'SQLite', 'htmx', 'Docker'],
  },
  {
    slug: 'qr-profiles', name: 'QR Social Profiles', kind: 'Web',
    summary: 'One printed QR code opens a branded page of company links that can change at any time.',
    features: [
      'Links change without reprinting the QR code',
      'Download the code as SVG, PNG, JPG or PDF',
      'Save-contact button and click counts on every link',
      'Stores no IP addresses, cookies or visitor identifiers',
    ],
    stack: ['Go', 'SQLite', 'htmx', 'Docker', 'Cloudflare'],
  },
  {
    slug: 'contact-harvester', name: 'Website Contact Harvester', kind: 'Automation',
    summary: 'Reads a spreadsheet of company websites and fills in the public contact details from each one.',
    features: [
      'Finds emails, phone numbers, WhatsApp and social links, and notes the page each email came from',
      'Follows contact pages in several languages, and reads PDF brochures when a page has no email',
      'Obeys robots.txt and leaves sites alone when they say no to bots',
      'Retries slow sites, opens JavaScript sites in a browser, and checks archived copies of dead ones',
      'Gives every row a plain status, with 34 automated tests behind it',
    ],
    stack: ['Python', 'Playwright', 'Beautiful Soup', 'openpyxl', 'PyInstaller'],
  },
  {
    slug: 'employee-qr-cards', name: 'Employee QR Cards', kind: 'Web',
    summary: 'Staff ID cards with a QR code that keeps working when the person\'s details change.',
    features: [
      'Each code opens a permanent page, so a printed badge never goes out of date',
      'Switching off a card hides all personal details when it is scanned',
      'Download one code, all codes as a ZIP, or a sheet of printable badges',
      'Imports the staff list from Excel without creating duplicates',
    ],
    stack: ['Python', 'Flask', 'SQLite', 'htmx', 'Docker'],
  },
  {
    slug: 'document-hub', name: 'Document Hub', kind: 'Web',
    summary: 'Shares brochures, product images and videos through simple links instead of heavy email attachments.',
    features: [
      'Private link for each company profile, and one catalogue page for all products',
      'PDFs, images and videos open in the browser, with a download button',
      'Handles uploads up to 500 MB',
      'A small Go program with no outside libraries',
    ],
    stack: ['Go', 'htmx', 'Docker'],
  },
  {
    slug: 'office-server', name: 'Office Server', kind: 'Linux',
    summary: 'A Linux server built for the office. It keeps company files in-house and runs the automation bots day and night.',
    features: [
      'Set up and configured a server PC for the office',
      'Nextcloud gives the company its own private cloud for storing and sharing files',
      'Staff reach it on the office network, and from anywhere through a public web address',
      'Hosts the automation bots around the clock',
    ],
    facts: ['24/7 home for the bots', '0 paid cloud servers', '2 ways to reach it'],
    stack: ['Linux', 'Nextcloud', 'Networking'],
  },
]

// The projects the CV puts forward, in this order.
const KEY = ['omnichannel-chatbot', 'whatsapp-auto-reply', 'textile-erp', 'surfing-online-isp', 'cold-email-platform', 'email-finder', 'office-server']

// Repos you publish later show up by themselves after `npm run sync`.
const known = new Set(curated.map((p) => p.repo))
const discovered: Project[] = repos
  .filter((r) => !known.has(r.name))
  .map((r) => ({
    slug: r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name: r.name,
    kind: 'Repo',
    repo: r.name,
    summary: r.description || 'A public repository on my GitHub.',
    features: [],
    stack: r.language ? [r.language] : [],
  }))

// A curated project whose repo is hidden or deleted loses its link but stays listed.
export const projects: Project[] = [
  ...KEY.map((slug) => ({ ...curated.find((p) => p.slug === slug)!, featured: true })),
  ...curated.filter((p) => p.repo),
  ...discovered,
  ...curated.filter((p) => !p.repo && !KEY.includes(p.slug)),
].map((p) => (p.repo && !repoOf(p) ? { ...p, repo: undefined } : p))

export const isPublic = (p: Project) => Boolean(p.repo)
export const findProject = (slug?: string) => projects.find((p) => p.slug === slug)
