# Mantine Builder v5 — overhaul plan

This folder is the source of truth for the v5 overhaul. Every implementation agent reads this
file first, then the spec for its workstream.

## Goals

1. **Cloudflare-native, free-tier friendly.** API on a Cloudflare Worker, data in D1 (SQLite),
   files in R2, realtime in Durable Objects. Every static app (client, auth, admin, landing,
   preview, docs) is served as Workers static assets. No Postgres, Redis, MinIO, Docker, nginx.
2. **Latest everything.** Mantine 9, React 19.3, React Router 8, TypeScript 7, Vite 8 through
   **Vite+** (`vite-plus`, `vp` CLI). Oxlint + Oxfmt replace ESLint + Prettier entirely.
   `vp run` replaces Turborepo.
3. **Code export.** Pages export to clean React + Mantine TSX, themes to `createTheme(...)`,
   whole projects to a ready-to-run Vite app (zip / StackBlitz).
4. **Multiplayer.** Shared projects with invitations and roles; live presence (avatars, cursors,
   selections) and live edits, Figma style.
5. **AI (Claude).** Generate and edit pages and themes from prompts, screenshots and logos;
   Claude edits through the same operations a human uses, so undo and multiplayer just work.
6. **UX that says "wow".** Accessibility, panel layout, keyboard shortcuts, command palette,
   onboarding, empty states.
7. **Tests everywhere.** Unit tests for pure logic, integration tests for the API, component tests
   for key UI.

## Workstreams and phases

| Phase | Workstream | Spec | Owns |
|---|---|---|---|
| 1 | Toolchain + dependencies + Mantine 9 | `01-toolchain.md` | everything except `apps/server/**` |
| 1 | Backend on Workers + D1 + R2 | `02-backend.md` | `apps/server/**` |
| 1 | Code export engine | `03-codegen.md` | `packages/codegen/**` (new) |
| 1b | Realtime collaboration core | `04-collab-core.md` | `packages/collab/**` (new) |
| 2 | Sharing + realtime integration | `05-*.md` | written after phase 1 |
| 2 | AI features | `06-*.md` | written after phase 1 |
| 3 | UX overhaul | `07-*.md` | written after phase 2 |

Phase 1 workstreams run in parallel in separate git worktrees. **Stay inside the files you own.**
If you believe a file outside your ownership must change, do not change it: write the needed
change in your final report instead.

## Conventions (all workstreams)

- **Language:** code, comments, commit messages and docs in English. UI strings go through
  i18next with both `en` and `es` translations (Spanish is rioplatense: "vos", not "tú").
- **Commits:** Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `chore(deps): ...`,
  `test(scope): ...`, `refactor(scope): ...`). Commit in small logical steps. Never push.
  Never add co-author or attribution trailers.
- **Package manager:** pnpm workspace. Run installs from the repo root.
- **Style:** match the surrounding code. TypeScript strict. No `any` unless unavoidable (comment why).
  Prefer small pure functions with tests over clever code.
- **Tests:** Vitest through Vite+: `import { describe, it, expect, vi } from "vite-plus/test"`.
  Test files colocated: `foo.ts` → `foo.test.ts`.
- **Secrets:** never commit secrets. Local Worker secrets live in `apps/server/.dev.vars`
  (gitignored). Never print secret values in logs or reports.
- **Done means verified:** before your final report, run the checks listed in your spec and paste
  the real result (pass/fail counts). If something fails and you cannot fix it, say so plainly.

## Final report format (every agent)

Keep it under 60 lines:
1. Branch name and list of commits (one line each).
2. What was done, by area.
3. Verification commands run and their actual results.
4. Known gaps, failing checks, TODOs, and any change needed outside your ownership.

## Running things locally inside a worktree (phase 2+)

Several engineers run dev servers at the same time, so each uses its own ports (given in your
task). Setup in your worktree:
- Dev TLS certs: copy `/Volumes/Disquitoooo/random/mantinebuilder/apps/client/certs/*.pem` into your
  worktree's `apps/client/certs/` (the other apps symlink to it). They are gitignored.
- Worker secrets: copy `/Volumes/Disquitoooo/random/mantinebuilder/apps/server/.dev.vars` into your
  worktree's `apps/server/` (gitignored; never print it).
- Worker: `pnpm --filter @mantinebuilder/server run db:migrate:local` then
  `pnpm --filter @mantinebuilder/server exec wrangler dev --port <WORKER_PORT>`.
- Frontends: `VITE_API_DEV_TARGET=http://127.0.0.1:<WORKER_PORT> VITE_DEV_PORT=<CLIENT_PORT>
  pnpm --filter @mantinebuilder/client dev` (auth: `VITE_AUTH_DEV_PORT`, admin: `VITE_ADMIN_DEV_PORT`).
  Hosts are `https://app.mantinebuilder.test:<port>`, `https://auth.mantinebuilder.test:<port>` (already in
  /etc/hosts). Add your ports to `CORS_ALLOWED_ORIGINS` in your local `.dev.vars` if needed.
- Dev emails (sign-up codes etc.): `GET /api/dev/emails?to=<email>` on the Worker.
- **Do not use the in-app browser pane** (it is shared with other engineers); verify with
  tests, `curl`, and scripts. The lead does the browser checks.
- Always stop the servers you started before finishing.
