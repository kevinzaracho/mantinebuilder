# Deployment (Cloudflare)

Mantine Builder runs on Cloudflare only:

| Piece | Cloudflare product | Config |
|---|---|---|
| API (`apps/server`) | Worker (Hono) | `apps/server/wrangler.jsonc` |
| Database | D1 (SQLite), binding `DB` | `database_name: mantinebuilder-api` |
| Files (avatars) | R2, binding `FILES` | `bucket_name: mantinebuilder-files` |
| Realtime rooms | Durable Object `ProjectRoom` (SQLite-backed), binding `ROOMS`, one object per project | `durable_objects`, `migrations` |
| Rate limits | Rate Limiting bindings `RATE_LIMITER`, `RATE_LIMITER_STANDARD`, `AI_RATE_LIMITER` | `ratelimits` |
| Daily cleanup | Cron trigger `17 3 * * *` (UTC) | `triggers.crons` |
| Frontends (client, auth, admin, landing, preview, docs) | Workers static assets | each app's `wrangler.jsonc` |

Environments: the top-level config in `wrangler.jsonc` is for local development (`wrangler dev`).
`env.production` holds the production values and bindings. Every production command passes
`--env production`.

## 1. Create the resources (once)

```sh
pnpm exec wrangler login            # or set CLOUDFLARE_API_TOKEN (see .env.example)
pnpm exec wrangler d1 create mantinebuilder-api
pnpm exec wrangler r2 bucket create mantinebuilder-files
```

Copy the `database_id` printed by `d1 create` into
`apps/server/wrangler.jsonc` under `env.production.d1_databases[0].database_id`
(replace `REPLACE_WITH_D1_DATABASE_ID`).

Set the production values in `env.production.vars` in the same file. Every `REPLACE_WITH_*`
value must be filled before deploying:

- `CORS_ALLOWED_ORIGINS`: the app origins, comma separated (for example
  `https://app.example.com,https://auth.example.com`).
- `COOKIE_DOMAIN`, `SESSION_COOKIE_DOMAIN`, `EASY_SIGNIN_COOKIE_DOMAIN`: the parent domain
  shared by the apps (for example `.example.com`), so the session cookie works everywhere.
- `PUBLIC_API_URL`: the API origin (for example `https://api.example.com`).
- `APP_URL`, `AUTH_URL`, `PREVIEW_URL`: the frontend origins.
- `MAILGUN_DOMAIN`, `MAILGUN_FROM`: the verified Mailgun sending domain and sender.
- `AI_MODEL`, `AI_DAILY_REQUESTS_FREE`, `AI_DAILY_REQUESTS_PRO`: already set (`claude-opus-5-5`,
  60 and 1000 requests per user per UTC day). Change them only on purpose.

Rate limiting namespace ids (`namespace_id`) are account-wide and must be unique. The values in
`wrangler.jsonc` are:

| Binding | Local (`wrangler dev`, top level) | Production (`env.production`) | Limit |
|---|---|---|---|
| `RATE_LIMITER` | `1001` | `2001` | 10 calls per 60 s (auth, strict tier) |
| `RATE_LIMITER_STANDARD` | `1002` | `2002` | 20 calls per 60 s (auth, standard tier) |
| `AI_RATE_LIMITER` | `1003` | `2003` | 30 calls per 60 s (AI proxy burst) |

Change a production id if another Worker in your account already uses it. Windows longer than
60 s (password recovery, sign-up) use the D1 counter table, not a binding.

## 2. Secrets

Secrets are never in `wrangler.jsonc`. Set each one with `wrangler secret put`. The deploy check
(section 5) refuses to deploy until all three required secrets are set on the production Worker:

| Secret | Required | Used for |
|---|---|---|
| `PASSWORD_PEPPER` | yes | Pepper added to every stored password hash |
| `MAILGUN_API_KEY` | yes | Sending sign-up, recovery and invitation emails |
| `ANTHROPIC_API_KEY` | yes | The AI proxy (`/api/ai/...`). Without it the proxy answers 503 `AI_NOT_CONFIGURED` |

```sh
openssl rand -base64 32             # generate a value for PASSWORD_PEPPER
pnpm --filter @mantinebuilder/server exec wrangler secret put PASSWORD_PEPPER --env production
pnpm --filter @mantinebuilder/server exec wrangler secret put MAILGUN_API_KEY --env production
pnpm --filter @mantinebuilder/server exec wrangler secret put ANTHROPIC_API_KEY --env production
pnpm --filter @mantinebuilder/server exec wrangler secret list --env production   # names only
```

`PASSWORD_PEPPER` is part of every stored password hash. Changing it makes every password
invalid, so store it in your password manager before you deploy and never rotate it casually.
`ANTHROPIC_API_KEY` is a live key: never write it into a file in the repository. The local
equivalent is `apps/server/.dev.vars` (gitignored), and it is the only place a local key belongs.

Local development reads the same names from `apps/server/.dev.vars`. The template is
`apps/server/.dev.vars.example`.

## 3. Apply migrations

```sh
pnpm --filter @mantinebuilder/server db:migrate:remote
```

This runs `wrangler d1 migrations apply mantinebuilder-api --remote --env production` against the
files in `apps/server/migrations/`. Applied migrations are recorded in the `d1_migrations`
table. New schema changes: edit `apps/server/src/db/schema.ts`, then run
`pnpm --filter @mantinebuilder/server db:generate` and commit the new SQL file.

## 4. Import the existing Postgres data (one time, optional)

Run this only on an empty D1 database that already has the migrations applied.

```sh
DATABASE_URL='postgresql://…' node --experimental-strip-types \
  apps/server/scripts/export-postgres.ts ./d1-import.sql
pnpm exec wrangler d1 execute mantinebuilder-api --remote --env production --file ./d1-import.sql
```

The export script (Node 24) converts the rows for D1:

- Dates become epoch milliseconds. Json and string arrays become JSON text.
- Session and admin session tokens become their SHA-256 (`tokenHash`), so existing sessions keep
  working without storing raw tokens.
- Passwords are copied as bcrypt hashes with `passwordAlgo = "bcrypt-legacy"`. Those users
  cannot sign in with their password. The API answers `409 PASSWORD_RESET_REQUIRED`, and they
  reset it with an email code.

Delete `d1-import.sql` after the import: it contains user emails and password hashes.

## 5. Deploy the API

```sh
pnpm --filter @mantinebuilder/server run deploy     # check, then wrangler deploy --env production
pnpm --filter @mantinebuilder/server deploy:dry-run  # bundle only, no upload
curl https://api.example.com/api/health        # expect {"status":"ok"}
```

`deploy` runs `scripts/check-production-config.mjs` first. It fails when `wrangler.jsonc` still
has a `REPLACE_WITH_` value, when `wrangler login` is missing, or when one of the three secrets in
section 2 is not set on the production Worker. It reads secret names only, never values.

Attach the API to its domain under **Workers & Pages > mantinebuilder-api > Settings > Domains &
Routes** (custom domain), or with a `routes` entry in `wrangler.jsonc`.

## 6. Deploy the frontends

Each static app deploys with its own `wrangler.jsonc` (from the toolchain workstream):

```sh
pnpm exec wrangler deploy --config apps/client/wrangler.jsonc
```

Give each app a custom domain that matches its origin in `CORS_ALLOWED_ORIGINS`. In production
the frontends call `PUBLIC_API_URL` directly, so no `/api` proxy is needed there.

## 7. Operations

- Logs: `pnpm exec wrangler tail mantinebuilder-api --env production`.
- Cron: the daily cleanup removes expired sessions, codes, easy sign-in tokens and previews,
  rate-limit counters, dev emails older than 7 days and error logs older than 30 days. It also
  removes project invitations that expired, were accepted or were revoked. Pending registrations
  are kept on purpose. Check runs with the Worker logs (`[scheduled] Cleanup finished`).
- Account deletion: a user who owns projects releases them first. The longest-standing active
  editor becomes owner. A project with another owner stays as it is. A project with no active
  editor is soft-deleted. The rooms of the affected projects re-check their members, so the
  removed owner's sockets close and the new owner's role is applied.
- Deleting a project closes every open realtime socket of that project (close code 4003).
- Error reports from frontends land in the `ErrorLog` table. Repeated errors with the same
  fingerprint are counted in `count` for 24 hours.
- AI usage: every proxied request is one `AiUsage` row. Its input and output token counts are
  written when the upstream stream ends, or when the browser disconnects.

## Free-plan limits that matter

Check the current numbers in the Cloudflare dashboard before you launch:

- Workers: 100,000 requests per day, and 10 ms of CPU per request. Password hashing runs in
  the browser (PBKDF2), not in the Worker, for this reason.
- D1: 100,000 row writes per day.
- R2: 10 GB of storage. Avatars are capped at 1 MB each.

## Local development

```sh
cp apps/server/.dev.vars.example apps/server/.dev.vars   # then set PASSWORD_PEPPER
pnpm --filter @mantinebuilder/server dev                       # migrates local D1, runs wrangler dev on :8787
pnpm --filter @mantinebuilder/server test                      # integration tests on a local D1 and R2
```

`apps/server/.dev.vars` is gitignored and holds local secrets only. Captured emails (anything
not sent through Mailgun) are readable at `GET /api/dev/emails?to=<address>` outside production.
