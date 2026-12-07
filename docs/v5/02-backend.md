# Phase 1 · Backend on Cloudflare Workers + D1 + R2

Read `docs/v5/README.md` first.

**You own:** `apps/server/**` (rewrite it in place), `packages/shared/src/schemas/auth.ts`,
`packages/shared/src/schemas/admin.ts`, and the new `packages/shared/src/auth/**`.
`docs/deployment.md` and `.env.example` are yours too.

The current server (Node HTTP + Prisma/Postgres + Redis + MinIO + bcrypt + Jimp) is the
**behavioral reference**: read every `apps/server/api/**/route.ts` and `apps/server/lib/*.ts`
before deleting them. Keep **every URL, method, request shape and response shape identical**
(the frontends must keep working) except where this spec says otherwise.

## Stack

- Cloudflare Worker, TypeScript, `wrangler` latest (`wrangler.jsonc`, `compatibility_date`
  recent, `compatibility_flags: ["nodejs_compat"]` only if a dependency needs it).
- **Hono** (latest) for routing and middleware.
- **D1** through **Drizzle ORM** (`drizzle-orm/d1`, `drizzle-kit` for SQL migrations in
  `apps/server/migrations/`, applied with `wrangler d1 migrations apply`).
- **R2** for files (avatars now; more later).
- Web Crypto for everything crypto. No bcrypt, no Node-only deps, no Redis, no MinIO, no Prisma,
  no Jimp, no tsx, no dotenv, no prettier. Remove `Dockerfile`, `docker-entrypoint.sh`,
  `.prettierrc`, `.prettierignore`, `prisma/`, `prisma.config.ts`, `test-email.ts`, old `api/`,
  `lib/`, `server/`, `server.ts` once ported.
- Bindings get passed explicitly through Hono's `c.env` (typed `Env`), **not** via
  `import { env } from "cloudflare:workers"`, so the app can run under Node in tests.

Layout:

```
apps/server/
  wrangler.jsonc          D1 binding DB, R2 binding FILES, ratelimit binding RATE_LIMITER,
                          cron trigger (daily cleanup), vars; dev port 8787
  drizzle.config.ts
  migrations/0001_init.sql (generated)
  src/index.ts            export default { fetch: app.fetch, scheduled }
  src/app.ts              Hono app: CORS, error handler, route registration
  src/env.ts              Env / AppContext types
  src/db/schema.ts        Drizzle tables
  src/db/client.ts        getDb(env)
  src/db/ids.ts           createId() → CUID-compatible ids ("c" + 24 base36 chars)
  src/lib/*.ts            auth, sessions, cookies, crypto, email, rate-limit, validation, files…
  src/routes/<area>/*.ts  one module per area, handlers ported from api/**/route.ts
  src/scheduled.ts        cron cleanup
  test/**                 integration tests
  vite.config.ts          Vite+ test config for this package
```

## Data model (D1 / SQLite via Drizzle)

Port every Prisma model in `apps/server/prisma/schema.prisma` keeping **table and column names
identical** (PascalCase tables, camelCase columns) so a data migration from Postgres stays
simple. Rules:
- ids: text primary keys from `createId()` (must pass `z.string().cuid()`; the shared schemas
  validate ids with `.cuid()`).
- dates: `integer` with `mode: "timestamp_ms"`; API responses keep ISO strings as today.
- `Json` columns: `text` with `mode: "json"` and a TypeScript type.
- `EasySignIn.emails String[]` → JSON text array.
- Keep indexes and unique constraints. Cascades: replicate `onDelete` behavior with foreign
  keys (`PRAGMA foreign_keys` is on in D1) or explicit deletes inside `db.batch`.
- Soft delete: replicate `lib/prisma-soft-delete.ts` semantics explicitly (queries filter
  `deletedAt IS NULL` where the old extension did; deletes set `deletedAt` where it did).
- Drop `PresignedUrlCache`.

Changes and additions:
- `User`: add `plan text not null default 'free'`; replace `password` with
  `passwordHash`, `passwordSalt`, `passwordIterations integer`, `passwordAlgo text`
  (`"pbkdf2c-hmac"` for new accounts, `"bcrypt-legacy"` for migrated ones).
- `AdminUser`: same password columns.
- `Session` / `AdminSession`: store `tokenHash` (SHA-256 of the cookie token, base64url) instead
  of the raw token.
- `ErrorLog`: add `count integer default 1` and `lastSeenAt`; inserting an error with a
  fingerprint seen in the last 24 h increments the existing row instead of adding one.
- New `ProjectInvitation` (id, projectId, email, role, tokenHash, invitedById, createdAt,
  expiresAt, acceptedAt nullable, revokedAt nullable) — table only for now; endpoints come in
  phase 2.
- New `AiUsage` (id, userId, projectId nullable, feature text, inputTokens, outputTokens,
  createdAt) — table only for now.
- New `DevEmail` (id, to, subject, text, html, createdAt) — used only when `ENVIRONMENT` is not
  `production` (see Email).

## Auth: client-side key derivation (fits the 10 ms CPU budget)

Workers Free gives 10 ms CPU per request, so the server can't run bcrypt/Argon2/PBKDF2 at a safe
cost. The browser does the slow KDF; the server stores a peppered HMAC of the derived key
(same model as Bitwarden).

Shared helper (you write it, frontends use it later) in `packages/shared/src/auth/kdf.ts`:
- `PASSWORD_KDF = { algorithm: "pbkdf2-sha256", iterations: 600_000 }`
- `generateSalt(): string` — 16 random bytes, base64url.
- `derivePasswordKey(password, salt, iterations): Promise<string>` — `password.normalize("NFKC")`,
  Web Crypto PBKDF2-SHA256, 32 bytes, base64url. Works in browsers, Workers and Node 24.
- Unit tests (use a low iteration count in tests; check a known vector).

Protocol (update `packages/shared/src/schemas/auth.ts` and `admin.ts` accordingly; every
`password`/`newPassword`/`currentPassword` field becomes a derived key plus KDF params where a new
secret is set):
- `POST /api/auth/prelogin` `{ email }` → `{ algorithm, iterations, salt }`. Unknown or legacy
  email → deterministic fake salt `base64url(HMAC-SHA256(PASSWORD_PEPPER, "salt:" + email))[0..22]`
  with default iterations (no account enumeration).
- Sign-up: `{ ..., passwordKey, passwordSalt, passwordIterations }`.
- Sign-in: `{ email, passwordKey, ... }`.
- Change password: `{ currentPasswordKey, newPasswordKey, newPasswordSalt, newPasswordIterations }`.
- Reset password (code flow): `{ email, code, newPasswordKey, newPasswordSalt, newPasswordIterations }`.
- Admin endpoints mirror the same (`/api/admin/auth/prelogin`, setup, sign-in, change/reset).
- Server: `passwordHash = base64url(HMAC-SHA256(PASSWORD_PEPPER, passwordKey))`, constant-time
  comparison (implement it; `crypto.subtle.timingSafeEqual` is Workers-only).
- Accounts with `passwordAlgo = "bcrypt-legacy"`: sign-in returns HTTP 409
  `{ error: true, code: "PASSWORD_RESET_REQUIRED", message }` and the user must reset by email
  code.
- Server-side password strength rules can no longer run: keep the length/shape validation of the
  derived key only; strength checks move to the frontends (note it in your report).
- Sessions: random 32-byte token (base64url) in the cookie; DB stores its SHA-256. Same cookie
  names, attributes and domain logic as `lib/cookieConfig.ts` / `lib/withCookiesResponse.ts`.
  One indexed D1 lookup per authenticated request; no cache layer.

## Other ports

- **Rate limiting:** `RATE_LIMITER` ratelimit binding (`env.RATE_LIMITER.limit({ key })`, period
  10 or 60 s). Keep the same protected endpoints and keys as `lib/rate-limit.ts`. If the binding
  is missing (tests, some local setups) fall back to a small in-memory limiter per isolate.
- **Email:** keep the Mailgun HTTP API (`fetch`), same templates. When `MAILGUN_API_KEY` is not
  set or `ENVIRONMENT !== "production"`, do not call Mailgun: `console.log` the email and insert
  it into `DevEmail`. Expose `GET /api/dev/emails?to=<email>` (latest first, JSON) **only** when
  `ENVIRONMENT !== "production"` — used by tests and local manual testing.
- **Avatars:** the client will resize to 256×256 before upload (phase 2). The server accepts
  `image/png`, `image/jpeg`, `image/webp` up to 1 MB, checks magic bytes, stores
  `avatars/<createId()>.<ext>` in R2, deletes the previous one, and serves files at
  `GET /api/files/avatars/:key` (R2 stream, `Cache-Control: public, max-age=31536000, immutable`,
  correct content type, 404 when missing). `avatarUrl` helpers return
  `${PUBLIC_API_URL}/api/files/avatars/<key>` (relative `/api/files/...` when `PUBLIC_API_URL`
  is empty).
- **History throttling:** page and theme updates create a history snapshot only if the latest
  snapshot of that page/theme is older than 5 minutes (`HISTORY_SNAPSHOT_INTERVAL_MS`), or the
  change is a restore/import. Cap history at the latest 200 entries per page/theme.
- **Transactions:** D1 has no interactive transactions. Use `db.batch([...])` for multi-statement
  writes that must be atomic.
- **Cron (daily):** delete expired sessions, admin sessions, codes, easy sign-ins, expired
  previews, `DevEmail` older than 7 days, error logs older than 30 days.
- **CORS:** same allowlist logic as `server.ts` (`CORS_ALLOWED_ORIGINS`, credentials, `Vary`).
- **Logging:** keep `lib/logger.ts` semantics with `console.*` (Workers logs).

## Config

`wrangler.jsonc` vars: `ENVIRONMENT`, `CORS_ALLOWED_ORIGINS`, `COOKIE_DOMAIN`, `COOKIE_SECURE`,
`COOKIE_SAMESITE`, `SESSION_COOKIE_DOMAIN`, `EASY_SIGNIN_COOKIE_DOMAIN`, `PUBLIC_API_URL`,
`APP_URL`, `AUTH_URL`, `PREVIEW_URL`, `MAILGUN_DOMAIN`, `MAILGUN_FROM`, `MAILGUN_API_URL`.
Secrets: `MAILGUN_API_KEY`, `PASSWORD_PEPPER`, `ANTHROPIC_API_KEY` (used in phase 2).
Use `env.<name>` blocks for production vs local values. Local dev:
`.dev.vars.example` (committed) and `.dev.vars` (gitignored, create it with a random
`PASSWORD_PEPPER`; never commit). Local values: `ENVIRONMENT=development`,
`COOKIE_DOMAIN=.mantinebuilder.test`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=Lax`,
`PUBLIC_API_URL=` (empty: frontends proxy `/api` to `http://127.0.0.1:8787`),
`CORS_ALLOWED_ORIGINS` with the `https://*.mantinebuilder.test:<port>` dev origins.
Scripts in `apps/server/package.json`: `dev` (`wrangler dev --port 8787` after applying local
migrations), `deploy`, `db:generate` (drizzle-kit), `db:migrate:local`, `db:migrate:remote`,
`types` (`wrangler types`), `test` (`vp test`).

## Tests (Vitest via `vite-plus/test`, integration against local D1/R2)

`@cloudflare/vitest-pool-workers` requires Vitest 4 and Vite+ ships Vitest 5, so don't use it.
Instead run the Hono app in Node with real local bindings from wrangler's
`getPlatformProxy()` (or Miniflare), apply the migrations to a fresh database per test file, and
call `app.request(path, init, env)`. Add `vite-plus` to this package's devDependencies.

Cover at least: CORS preflight; prelogin (known, unknown, legacy); full sign-up with the code
read from `/api/dev/emails`; sign-in/out; session check; sessions list/revoke; forgot/reset
password; change password/email/username; delete account; easy sign-in flow; legacy account →
409; rate limiting kicks in; projects new/list/details/rename/set-home/delete with role checks
(viewer cannot edit, editor cannot delete, owner can); pages new/get/list/update/duplicate/
delete/history/restore incl. history throttling; themes new/list/edit/current/history/restore;
preview create/get/list/update/delete incl. expiry and private previews; avatar upload
(valid, wrong type, too big) and serving; admin setup → confirm → sign-in → dashboard, users,
projects, sessions, errors, reviews; log/error dedupe by fingerprint; review submit; legal
endpoints; health; scheduled cleanup removes expired rows.

## Verification (paste real output in your report)

- `pnpm install` OK; `pnpm --filter @mantinebuilder/server exec wrangler types` OK.
- `pnpm --filter @mantinebuilder/server test` → all pass (give counts).
- TypeScript check of `apps/server` passes (tsconfig must be TS 7 compatible: no `baseUrl`,
  `moduleResolution: "bundler"`, explicit `types`).
- `pnpm --filter @mantinebuilder/server exec wrangler deploy --dry-run --outdir /tmp/<dir>` succeeds;
  report the bundle size.
- `wrangler dev` starts; `curl http://127.0.0.1:8787/api/health` returns OK; stop it.

## docs/deployment.md

Rewrite for Cloudflare: create D1 database and R2 bucket, put secrets, apply migrations, deploy
API, deploy each static app (their `wrangler.jsonc` comes from the toolchain workstream), custom
domains, and the free-plan limits that matter (100k requests/day, 10 ms CPU, D1 100k writes/day,
R2 10 GB). Add a short section and a script (`apps/server/scripts/export-postgres.ts`, run with
Node 24) that exports an existing Postgres database into a SQL file for
`wrangler d1 execute --file`, marking imported passwords as `bcrypt-legacy`.
