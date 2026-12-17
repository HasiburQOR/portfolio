# Portfolio

Hasibur Rahman's portfolio, styled after the Hyprland and Gruvbox desktop in
[dotfiles](https://github.com/HasiburQOR/dotfiles), with an assistant that answers
questions about the CV and GitHub projects.

## Run it

```bash
npm install
cp .env.example .env.local   # set ADMIN_PASSWORD, at least 10 characters
npm run dev                  # http://localhost:3000
```

Then open `/admin`, sign in, and add a provider under **AI providers**.
Until you do, the assistant answers by quoting the best matching note.

Needs Node 22.13 or newer, for the built-in SQLite.

## Change things

| To change | Where |
|---|---|
| Projects | `/admin`, Projects |
| What the assistant knows | `/admin`, Knowledge (type notes, or import .md and .txt files) |
| AI services, API keys and their order | `/admin`, AI providers |
| Assistant instructions, daily limit, search by meaning | `/admin`, Assistant |
| Bio, experience, skills and contact shown on the pages | `content/profile.ts` |
| Project notes used on a fresh install | `content/notes.ts` |
| Photo | Replace `content/portrait.webp`, then `npm run portrait` |
| GitHub repo list, links and file lists | `npm run sync`, then rebuild |

The first run copies `content/` into the database. After that the database is the source
for projects and knowledge, so later edits to `content/projects.ts` have no effect.
If you change `content/profile.ts`, update the matching note in Knowledge too.

## How the assistant works

1. `lib/knowledge.ts` turns projects and notes into small facts. It rebuilds them after every edit.
2. `lib/retrieve.ts` ranks them by keyword (BM25), merged with search by meaning if you turn it on.
3. `lib/answer.ts` sends the top seven to the first provider that works and streams back an answer with sources.

Limits: 8 questions a minute and 60 a day per visitor, plus the daily limit for the whole site.
They are held in memory, so they reset on restart and apply to one container.

## Data and backups

Everything lives in the data folder (`./data`, or `/data` in Docker): the database, and `secret.key`,
which encrypts the API keys. Back up the folder as a whole. It is ignored by git and Docker builds.

## Animations

`components/fx.tsx`. They are on by default, and visitors can turn them off in the top bar. `components/Core.tsx` draws the live assistant, `components/shapes.ts` the pictures its dots form for each key project, and `components/Backdrop.tsx` the network behind the Ask and Contact pages.

## Deploy on Dokploy

1. Push this folder to a GitHub repository. `.env.local` and `data/` stay out of it.
2. In Dokploy, choose **Create Service > Compose**, pick the repository and branch,
   and set **Compose Path** to `./docker-compose.dokploy.yml`.
3. In **Environment**, set `ADMIN_PASSWORD` and `SITE_URL`. The compose file describes the rest.
4. In **Domains**, add your domain with service `portfolio`, port `3000` and HTTPS on.
5. Press **Deploy**, then open `/admin` on the live site and add your AI provider.

The live site starts with a fresh database made from `content/`, so local admin edits and AI keys
are not carried over. After that, everything is kept in the `portfolio_data` volume across deploys.
Back that volume up, and never delete it. Run one container only, because the database is a single file.

`/api/health` answers 200 when the server and its database work; Docker checks it every 30 seconds.
Run `npm test` before pushing.

To run the image without Dokploy:

```bash
docker build -t portfolio .
docker run -p 3000:3000 -v portfolio-data:/data --env-file .env.local portfolio
```
