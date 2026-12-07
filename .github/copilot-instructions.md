# Mantine Builder — Copilot Guidelines

* [Product Vision and Goals](../PRODUCT.md): Understand the high-level vision and objectives of the product to ensure alignment with business goals.
* [System Architecture and Design Principles](../ARCHITECTURE.md): Overall system architecture, design patterns, and design principles that guide development.
* [Contributing Guidelines](../CONTRIBUTING.md): Development setup, code style, commit conventions, and PR process.

Suggest to update these documents if you find any incomplete or conflicting information during your work.

## Project Quick Reference

- **Monorepo**: Vite+ (`vp`) + pnpm 12 workspaces, TypeScript 7, Node 24+.
- **Frontend**: React 19.3, Vite 8 (through Vite+), Mantine 9.7, TanStack Query 5, Zustand, React Router 8.
- **Backend**: Native Node.js HTTP server (no Express), Prisma 7, MinIO, Nodemailer.
- **Shared**: `packages/shared` with Zod schemas, types, roles — imported via `@shared/*`.
- **Deployment**: frontends on Cloudflare Workers static assets (`deploy` script per app). The backend is moving to Cloudflare Workers (in progress; see `docs/deployment.md`).

## Coding Conventions

- **Language**: TypeScript strict mode everywhere. Avoid `any`.
- **Components**: PascalCase filenames, one component per file, function declarations.
- **State**: Zustand for local/editor state, TanStack Query for server state. Never mix.
- **Validation**: All API input/output validated with Zod schemas from `@shared`.
- **Imports**: React → third-party → `@shared` → relative → `import type`.
- **Commits**: Conventional Commits (`feat(scope):`, `fix(scope):`, etc.).
- **Documentation**: JSDoc for all public exports.

## Rules

- Never write credentials, API keys, or secrets in git-tracked files. Use `.env` files only.
- When creating components, always check if a similar one already exists before creating new.
- When adding API routes, follow the existing file-based routing pattern in `apps/server/api/`.
- When modifying Zod schemas in `@shared`, update both client and server consumers.
- Run `pnpm run check` and `pnpm run build` before committing to verify changes.
