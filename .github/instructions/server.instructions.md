---
description: 'Guidelines for working with the Node.js backend API server.'
applyTo: 'apps/server/**'
---

# Mantine Builder Server Guidelines

## Architecture

- **Runtime**: Node.js 24 with `tsx` — no build step, TypeScript runs directly.
- **HTTP**: Native `node:http` / `node:https` server, **not** Express or Fastify.
- **Router**: Custom file-based router in `server/router.ts` — route files map to URL paths.
- **ORM**: Prisma 7 with `@prisma/adapter-pg`.
- **Auth**: Cookie-based sessions with bcrypt, rate limiting.

## Adding API Routes

1. Create a file in `api/<domain>/` matching the URL pattern (e.g., `api/projects/list.ts` → `GET /api/projects/list`).
2. Export a default function that receives `(req, res)` — standard Node.js `IncomingMessage` and `ServerResponse`.
3. Use `lib/validation.ts` to validate request bodies with Zod schemas from `@shared`.
4. Use `lib/response.ts` helpers for consistent JSON responses.
5. Use `lib/auth-middleware.ts` to protect authenticated routes.

## Key Libraries

| Module | Purpose |
|---|---|
| `lib/prisma.ts` | Prisma client singleton |
| `lib/auth.ts` | Session creation, validation, cleanup |
| `lib/email.ts` | Send transactional emails via Nodemailer |
| `lib/minioClient.ts` | S3-compatible file uploads |
| `lib/rate-limit.ts` | Request rate limiting |
| `lib/validation.ts` | Zod-based request validation |
| `lib/response.ts` | Standardized JSON responses |

## Conventions

- Always validate input with Zod schemas imported from `@shared`.
- Use `import type` for type-only imports.
- Handle errors with try/catch and return proper HTTP status codes.
- Never import from `apps/client` — shared code belongs in `packages/shared`.
- Path alias: `@/*` resolves to `apps/server/*`.
- Database migrations: `pnpm exec prisma migrate dev --name description_here`.
