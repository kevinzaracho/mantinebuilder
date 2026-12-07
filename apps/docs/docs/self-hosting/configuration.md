---
sidebar_position: 3
sidebar_label: "Configuration"
---

# Configuration reference

The API reads its settings from the Worker variables in `apps/server/wrangler.jsonc`, and its secrets from `wrangler secret put`. The top-level `vars` are for local development. The `env.production.vars` are for your deployment.

Never put a secret value in `wrangler.jsonc`, in a commit, or in a chat.

## Secrets

| Secret | Required | Purpose |
|--------|----------|---------|
| `PASSWORD_PEPPER` | Yes | Added to every stored password hash. Changing it invalidates all passwords. |
| `MAILGUN_API_KEY` | Yes | Sends sign-up, recovery and invitation emails. |
| `ANTHROPIC_API_KEY` | For AI | The AI proxy. Without it, AI requests answer that AI is not configured. |

## Addresses and cookies

| Variable | Example | Purpose |
|----------|---------|---------|
| `PUBLIC_API_URL` | `https://api.example.com` | The public address of the API. |
| `APP_URL` | `https://app.example.com` | The client app. Invitation links use it: `APP_URL/invite/<token>`. |
| `AUTH_URL` | `https://auth.example.com` | The auth app. |
| `PREVIEW_URL` | `https://preview.example.com` | The preview app. |
| `CORS_ALLOWED_ORIGINS` | `https://app.example.com,https://auth.example.com` | Comma-separated list of the frontend origins that may call the API. |
| `COOKIE_DOMAIN` | `.example.com` | Domain of the session cookie. Use the parent domain that all apps share. |
| `SESSION_COOKIE_DOMAIN`, `EASY_SIGNIN_COOKIE_DOMAIN` | `.example.com` | Domains of the other cookies. Use the same parent domain. |
| `COOKIE_SECURE` | `true` | Set to `true` in production. |
| `COOKIE_SAMESITE` | `Lax` | The SameSite setting of the cookies. |
| `ENVIRONMENT` | `production` | Set to `production` in production. It changes the invitation email limit and turns off the dev email endpoint. |

## Email

| Variable | Example | Purpose |
|----------|---------|---------|
| `MAILGUN_DOMAIN` | `mail.example.com` | The verified sending domain. |
| `MAILGUN_FROM` | `Mantine Builder <no-reply@mail.example.com>` | The sender address. |
| `MAILGUN_API_URL` | `https://api.mailgun.net` | The Mailgun API address. |

Outside production, emails that are not sent through Mailgun are kept for development. Read them with `GET /api/dev/emails?to=<address>`.

## Plans

| Variable | Default | Purpose |
|----------|---------|---------|
| `PLAN_FREE_PROJECTS` | `3` | Projects a Free user can own. |
| `PLAN_FREE_COLLABORATORS` | `3` | Collaborators per project on Free. |
| `PLAN_PRO_PROJECTS` | `unlimited` | Projects a Pro user can own. |
| `PLAN_PRO_COLLABORATORS` | `25` | Collaborators per project on Pro. |

A limit takes a positive whole number, or `unlimited` for no limit. A blank or invalid value falls back to the default.

The API reports the collaborator limits to the app, but it does not refuse an invitation that goes over the limit yet.

## AI

| Variable | Default | Purpose |
|----------|---------|---------|
| `AI_MODEL` | `claude-opus-5-5` | The Claude model used for every AI request. |
| `AI_DAILY_REQUESTS_FREE` | `60` | Requests per user per UTC day on Free. |
| `AI_DAILY_REQUESTS_PRO` | `1000` | Requests per user per UTC day on Pro. |

The daily values take a positive whole number only.

## Rate limits

The rate-limit bindings are declared in `wrangler.jsonc` with a fixed limit each:

| Binding | Limit | Used for |
|---------|-------|----------|
| `RATE_LIMITER` | 10 calls per 60 seconds | Auth routes in the strict tier |
| `RATE_LIMITER_STANDARD` | 20 calls per 60 seconds | Standard auth routes |
| `AI_RATE_LIMITER` | 30 calls per 60 seconds | The AI proxy |

Each binding needs a `namespace_id` that is unique in your Cloudflare account. The local values are 1001 to 1003, and the production values are 2001 to 2003.

Invitation emails have their own limit: 100 emails per user per hour in production. Outside production the limit is 500.

## Local development

```sh
cp apps/server/.dev.vars.example apps/server/.dev.vars   # then fill in the values
pnpm --filter @mantinebuilder/server dev                       # migrates the local D1 database and starts wrangler dev on port 8787
pnpm --filter @mantinebuilder/server test                      # integration tests on a local D1 database and R2
```

`apps/server/.dev.vars` is ignored by Git. It holds local secrets only. Never copy a production secret into it.

## Operations

- Health check: `GET /api/health` returns `{"status":"ok"}`.
- Logs: `pnpm exec wrangler tail mantinebuilder-api --env production`.
- Daily cleanup: check the Worker logs for `[scheduled] Cleanup finished`.
- Deploy check: `pnpm --filter @mantinebuilder/server run deploy` checks the placeholders and the secrets before it deploys. The check reads secret names only.
