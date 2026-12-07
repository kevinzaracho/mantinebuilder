---
sidebar_position: 1
sidebar_label: "Overview"
---

# Self-hosting on Cloudflare

You can run your own copy of Mantine Builder on Cloudflare. Everything runs on Cloudflare products, and the setup fits the Free plan.

## What runs where

| Part | Cloudflare product | Notes |
|------|--------------------|-------|
| API | Worker, built with Hono | The code in `apps/server`. It serves accounts, projects, pages, themes, sharing, plans and the AI proxy. |
| Database | D1 (SQLite) | Binding `DB`. The schema migrations are in `apps/server/migrations`. |
| Files | R2 | Binding `FILES`. Stores the avatars. |
| Realtime rooms | Durable Object `ProjectRoom` | Binding `ROOMS`. One object per project, backed by SQLite. The API uses it to close open sockets when a project is deleted or its members change. The app does not connect to the room yet. |
| Rate limits | Rate Limiting bindings | `RATE_LIMITER`, `RATE_LIMITER_STANDARD` and `AI_RATE_LIMITER`. Windows longer than 60 seconds use a counter table in D1. |
| Daily cleanup | Cron trigger | Runs at 03:17 UTC every day. It removes expired sessions, codes and previews, old dev emails and error logs, and invitations that are expired, accepted or revoked. |
| Frontends | Workers static assets | The client, auth, admin, landing, preview and docs apps. Each one is built to static files and deployed as a Worker. |

## What you need

- A Cloudflare account, and Wrangler logged in to it.
- Node.js 24 or later, and pnpm.
- A Mailgun account with a verified sending domain. Sign-up codes, recovery codes and invitations are sent by email.
- An Anthropic API key, if you want Claude in the editor. Without the key, the AI endpoints answer that AI is not configured.
- A domain for the API, such as `api.example.com`, and a domain for each frontend, such as `app.example.com`. The frontend origins must be listed in the API's CORS settings.

## Free plan limits

The deployment notes list these Free plan limits. Check the current values in the Cloudflare dashboard before you launch:

- Workers: 100,000 requests per day, and 10 ms of CPU per request.
- D1: 100,000 row writes per day.
- R2: 10 GB of storage.

The password key derivation (PBKDF2) runs in the browser, not in the Worker, so the Worker stays within its CPU limit.

## Next steps

1. [Deploy your own copy](/self-hosting/deploy).
2. [Configuration reference](/self-hosting/configuration).
