# Mantine Builder

**Mantine Builder is a visual builder for [Mantine](https://mantine.dev) themes and pages, made to be used together by a team.**
Design a theme token by token, compose pages on a live canvas, and let Claude draft either one
from a sentence or a screenshot. Every change is live for your collaborators and undoable. When
you are done, export the result as Mantine code.

Version 5.0.0.

> **Status.** Mantine Builder was formerly called Overcore. The online version has been shut
> down: the project is published as source, and you run your own copy (see
> [Local development](#local-development) and [Deployment](#deployment)).

## What you can do

- **Theme editor.** Every Mantine theme token (colors and palettes, typography, spacing, radius,
  shadows, breakpoints, focus and motion) with a side-by-side light and dark preview across the
  Mantine components. Theme history keeps earlier states you can restore.
- **Page builder.** A canvas that renders your page with Mantine. Layers tree, insert panel,
  inspector, inline text editing, multi-select, copy and paste of nodes, zoom and pan, device
  widths, undo and redo, and a command palette (`Mod+K`) with the keyboard shortcuts listed in one sheet.
- **Claude, inside the editor.** Build or change a page or a theme from a prompt, with images
  attached. Nodes appear on the canvas while Claude writes them, as a dimmed ghost preview; the
  real change lands when the tool call is complete. Each Claude run is one undo step.
  Claude answers in the language you write in.
- **Projects with collaborators.** Invite people by email as viewers or editors. Everyone sees
  who is here, where they are, their cursor and their selection, and can follow someone. A
  person Claude is editing for shows a `+ Claude` badge to the others.
- **Export.** Pages become clean React and Mantine TSX, themes become `createTheme(...)`, and a
  whole project can be exported as a ready-to-run Vite app.
- **English and Spanish.** The interface is available in both languages, and so is Claude's
  reply: it follows the language of the request.

## Plans and limits

| | Free | Pro |
|---|---|---|
| Owned projects | 3 | unlimited |
| Collaborators per project | 3 | 25 |
| Claude requests per day | 60 | 1 000 |

Limits are set per deployment in `apps/server/wrangler.jsonc` and `.dev.vars`. When a limit is
reached, the app explains it and offers the Pro waitlist.

## Stack

| Layer | What it is |
|---|---|
| Frontend | React 19.3, Mantine 9, Vite 8 through Vite+ (`vp`), React Router 8, TanStack Query 5, Zustand, i18next |
| API | Hono on a Cloudflare Worker (`apps/server`), Drizzle ORM over D1 (SQLite) |
| Files | R2 (avatars) |
| Realtime | Durable Object `ProjectRoom`, one per project: live edits, presence and offline snapshots |
| AI | Claude through the Worker's proxy (`/api/ai`); the key never reaches the browser; `packages/ai` is the agent core |
| Tooling | pnpm 12 workspaces, TypeScript 7, Oxlint and Oxfmt through `vp check`, Vitest through `vp test`, Wrangler 4 |

Everything runs on Cloudflare's free tier: the static apps are Workers static assets, the data is
in D1, the files in R2 and the realtime rooms in Durable Objects.

## Repository layout

```
apps/
  client/     the editor, the start page and the theme editor (React SPA)
  server/     the API Worker: auth, projects, themes, pages, sharing, AI proxy, realtime rooms
  auth/       sign-in and sign-up app
  admin/      operations dashboard
  landing/    marketing site
  preview/    embeddable preview app
  docs/       documentation site
packages/
  shared/     Zod schemas, roles, types and constants shared by every app
  collab/     realtime protocol: page and theme operations, presence, rooms
  ai/         the Claude agent core: tools, prompts, the streaming loop
  renderer/   the page renderer used by the canvas and the previews
  codegen/    export to TSX, createTheme and the Vite project
  fonts/      the font catalog the editor can load
  brand/, templates/, examples/   brand assets, page templates, sample content
docs/v5/      the v5 plan, one file per workstream
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how these pieces talk to each other.

## Local development

You need Node 24 or later and pnpm 12 (pinned by `packageManager`; Corepack fetches it).

```bash
pnpm install
cp apps/server/.dev.vars.example apps/server/.dev.vars   # local secrets; never commit them
pnpm --filter @mantinebuilder/server run db:migrate:local      # local D1 schema
pnpm --filter @mantinebuilder/server run dev                   # the API Worker on http://127.0.0.1:8787
pnpm --filter @mantinebuilder/client run dev                   # the editor on https://app.mantinebuilder.test:5200
```

Then open `https://app.mantinebuilder.test:5200`. Two things the first run needs:

- The editor's dev server uses HTTPS with a wildcard certificate in `apps/client/certs/`
  (git-ignored; generate it with [mkcert](https://github.com/FiloSottile/mkcert), see
  [docs/development.md](docs/development.md)). Add `app.mantinebuilder.test` and `auth.mantinebuilder.test`
  to your hosts file, pointing at `127.0.0.1`.
- Sign-up codes are not emailed in development. Read them at
  `GET /api/dev/emails?to=<address>` on the Worker.
- AI is optional locally. Set `ANTHROPIC_API_KEY` in `apps/server/.dev.vars` to enable it; without
  it the AI routes answer `503 AI_NOT_CONFIGURED`.

Other scripts, from the repository root:

| Command | What it does |
|---|---|
| `pnpm exec vp check` | Format, lint and type checks for every package |
| `pnpm exec vp test run` | Every package's tests (Vitest through Vite+) |
| `pnpm --filter @mantinebuilder/client run build` | The editor's production build |
| `pnpm --filter @mantinebuilder/server exec wrangler deploy --dry-run` | Bundle the Worker without deploying it |

## Deployment

Production runs on Cloudflare: the API as a Worker with D1, R2 and the rooms, and each frontend
as a Worker with static assets. Create the resources once, set the three production secrets
(`ANTHROPIC_API_KEY`, `PASSWORD_PEPPER`, `MAILGUN_API_KEY`), then deploy with
`pnpm --filter @mantinebuilder/server run deploy` and `pnpm --filter @mantinebuilder/client run deploy`.
The steps, the bindings and the secrets are in [docs/deployment.md](docs/deployment.md).

## Documentation

| Document | What it covers |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Layers, data model, realtime and AI flows, conventions |
| [PRODUCT.md](PRODUCT.md) | What Mantine Builder is for, who it is for, and the current state |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute: branches, commits, checks |
| [docs/development.md](docs/development.md) | Local development in detail |
| [docs/deployment.md](docs/deployment.md) | Cloudflare resources, secrets and deploys |
| [docs/environment.md](docs/environment.md) | Environment variables |
| [docs/v5/](docs/v5/) | The v5 plan and its QA notes |

## License

MIT © Kevin Zaracho
