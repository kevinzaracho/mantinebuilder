# Mantine Builder · Architecture (v5)

Mantine Builder is a pnpm 12 monorepo run through the Vite+ CLI (`vp`). Everything is TypeScript 7.
The API is a Cloudflare Worker; the frontends are static apps served by Workers. There is no
Postgres, Redis, MinIO or Docker in v5.

## Layout

```
apps/
  client/    React 19.3 + Mantine 9 editor, start page, theme editor, sharing, AI panel
  server/    the API Worker (Hono): REST, sharing, plans, AI proxy, ProjectRoom Durable Object
  auth/      sign-in and sign-up SPA
  admin/     operations SPA (admin accounts, plan and usage reports)
  landing/   marketing SPA
  preview/   embeddable preview SPA
  docs/      documentation site
packages/
  shared/    Zod schemas, roles, types and constants (imported as @shared/*)
  collab/    page and theme operations, the room protocol, presence types
  ai/        the Claude agent core: prompts, tools, the streaming loop (no DOM)
  renderer/  the page renderer and the canvas bridge protocol
  codegen/   export to TSX, createTheme(...) and the runnable Vite project
  fonts/     the font catalog the editor can load
  brand/, templates/, examples/   brand assets, page templates, sample pages
```

## Frontend (`apps/client`)

Feature folders under `src/features/`, each with its own components, hooks and stores:
`account`, `ai`, `auth`, `collab`, `command-palette`, `editor` (the page and theme editors),
`examples`, `export`, `pages`, `plans`, `projects`, `sharing`, `shortcuts`, `start`.

- **State.** Zustand stores for the editor (the page store and the theme store hold the document
  being edited) and for the UI. TanStack Query 5 for server data. The collab store holds the
  room's connection, the people in it and this editor's own presence.
- **Editing path.** Every edit, a person's or Claude's, is a collab operation applied through the
  store's actions. The same path gives sync, undo and presence, so no feature writes the document
  directly.
- **Canvas.** The page is drawn inside an iframe (`/canvas.html`, its own React tree and Mantine
  provider). The editor and the canvas talk through the typed bridge in
  `packages/renderer/src/canvas-bridge.ts` (`CANVAS_*` messages, `postMessage`, origin-checked).
  The parent sends the document, selection, presence rects and the AI ghost preview; the canvas
  reports clicks, hovers, pointer and scroll, keys and clipboard.
- **Ghost preview.** While Claude streams an `insert_nodes` or `replace_node` input, the run
  parses the complete nodes so far (`parsePartialInsert`), compiles them and sends them with
  `CANVAS_SET_GHOST`. The canvas merges them into a copy of the tree and draws them dimmed and
  inert (`applyCanvasGhost`). The ghost never reaches the editor store, so nothing syncs until the
  tool input is final; then the runner applies the real ops and the ghost clears.

## Realtime (`apps/server/src/realtime`)

- One **ProjectRoom** Durable Object per project (binding `ROOMS`, SQLite-backed). A browser opens
  a WebSocket to the room; the room holds the documents of the project (pages and themes), applies
  operations, relays presence and persists changes.
- **Presence** is `{ location, cursor, selection, activity }` per connection. `activity` is
  `idle`, `editing` (an edit in the last few seconds) or `generating` (Claude is editing for that
  person); `generating` wins. Peers render it as the `+ Claude` badge on the avatar and the
  "Claude is editing…" tag near the person's pointer or selection.
- **REST and the room.** REST reads and writes go to D1. While a room is online the frontends do
  not save over REST; the room is the writer. A project's membership changes notify the room so
  open sockets close when access ends.

## AI (`packages/ai`, `apps/client/src/features/ai`, `apps/server/src/routes/ai`)

- **Browser loop.** `runAgent` streams one Messages request per turn through `@anthropic-ai/sdk`
  (`baseURL` = the Worker's `/api/ai`). It runs the tool calls in order, sends every result back in
  one user message, and stops on `end_turn`, a refusal, `max_tokens` with a cut-off tool input, or
  25 turns. Input is streamed with `eager_input_streaming`, so every tool input is validated by
  zod before a tool runs. `tool_partial` events carry the whole input streamed so far.
- **Tools** are pure executors over the current document. They return collab operations, which
  `createToolRunner` applies through the editor. One run is one undo group.
- **Proxy.** `POST /api/ai/v1/messages` in the Worker checks the session, the editor role on the
  project, a burst limit (`AI_RATE_LIMITER`) and the daily quota (`AiUsage`), then enforces the
  request policy: model forced to `AI_MODEL`, `max_tokens` clamped to 32 000, an allowlist of
  fields, images as base64 only, at most four cache breakpoints. The SSE stream is passed through
  unparsed; the key stays in the Worker (`ANTHROPIC_API_KEY`).
- **Prompt.** The system prompt is byte-stable (prompt caching). The answer language is the
  user's own; the interface language is only the default.

## Plans, limits and roles

| Limit | Where it is enforced |
|---|---|
| Owned projects (`PLAN_*_PROJECTS`) | `POST /api/projects/new`: a read before the insert, then a recount after it. An insert that leaves the user over the limit is removed again and refused with `PLAN_LIMIT_PROJECTS`. |
| Collaborators per project (`PLAN_*_COLLABORATORS`) | `POST /api/projects/:id/invitations`, against the **owner's** plan. Seats are the non-owner members plus the distinct open, unexpired invitations. A batch that does not fit is refused as a whole with `PLAN_LIMIT_COLLABORATORS`. |
| AI requests per day (`AI_DAILY_REQUESTS_*`) | The AI proxy, per user per UTC day. Refused with `AI_QUOTA_EXCEEDED` and `resetAt`. |

Every `PLAN_LIMIT_*` and `AI_QUOTA_EXCEEDED` answer is a 403 or 429 with `code`, `message` and
`details`, and the client opens the upgrade dialog for it wherever it came from.

Roles (server, per route): **viewer** reads. **editor** may edit the project's content: pages,
themes (create, update, restore), the current theme, the home page, and invite viewers.
**owner** also renames and deletes the project and its themes, manages invitations of any role,
removes members and transfers ownership when an owner account is deleted.

## Data model (D1)

```
User ──< Session · EasySignIn · RegisteredCode · RecoveryCode · PendingEmailChange
User ──< ProjectUserMember >── Project ──< Theme ──< ThemeHistory
                                      │           ──< Page ──< PageHistory · PagePreview
                                      └──< ProjectInvitation (token hash, role, expiry)
User ──< AiUsage (one row per request, feature from x-mantinebuilder-ai-feature)
RateLimitCounter (fixed windows, keys for rate limits and invitation e-mails)
```

Soft deletes (`deletedAt`) on projects, memberships, themes and pages. History tables keep
snapshots before a change, throttled per document. Admin accounts have their own tables.

## Design decisions

1. **One editing path.** Human and AI edits are the same operations, so undo, sync and presence
   need no special cases.
2. **The canvas is an iframe.** Mantine's styles and the user's theme cannot leak into the editor
   chrome, and the editor stays responsive while the page re-renders.
3. **The room is the writer while it is online.** REST saves are for offline and first loads.
4. **Plan limits are checked where the resource is created**, and a race on a count is closed by
   counting again after the write (D1 has no interactive transactions).
5. **AI never sees a secret.** The browser calls the Worker's proxy; the proxy holds the key,
   enforces the policy and the quota, and streams the answer through.
6. **Pure cores, thin shells.** `packages/ai`, `packages/collab` and `packages/renderer` are
   logic without DOM or network, and carry most of the tests.

## Infrastructure

- **Development:** `pnpm --filter @mantinebuilder/server run dev` (local D1 migrations, then
  `wrangler dev` on port 8787) and `pnpm --filter @mantinebuilder/client run dev` (HTTPS on port 5200,
  proxying `/api` to the Worker). See the README.
- **Checks:** `pnpm exec vp check` (Oxlint, Oxfmt, TypeScript 7) and `pnpm exec vp test run`
  (Vitest through Vite+). The pre-commit hook runs `vp check --fix` on staged files.
- **Production:** each frontend and the API are Workers deployed with `wrangler deploy`. The
  resources, bindings and secrets are in `docs/deployment.md`.

## Conventions

- Imports from shared code use the `@shared/*` alias; the server's own code uses `@/*`.
- One component per file, PascalCase file names. Tests sit next to the code (`*.test.ts(x)`), and
  server integration tests live under `apps/server/test/`.
- Conventional Commits: `feat(scope):`, `fix(scope):`, `refactor(scope):`, `test(scope):`.
- UI strings go through i18next with `en` and `es` resources in `apps/*/public/locales/`.
