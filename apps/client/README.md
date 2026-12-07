# @mantinebuilder/client

React 19 + Mantine 9 page builder, served as a static SPA on Cloudflare Workers.

## Commands

Run from the repository root (see the root README for setup):

- `pnpm run dev:client`: Vite dev server (regenerates the licenses file first).
- `pnpm run build:client`: `tsc -b` followed by `vp build`.
- `pnpm run test`: unit tests (Vitest through Vite+, jsdom environment).
- `pnpm --filter @mantinebuilder/client run deploy`: `wrangler deploy` with `wrangler.jsonc`.

Lint, format and type checks run from the root with `pnpm run check`.

## Configuration

- `vite.config.ts` holds the dev server, build and Vitest settings.
- In development `VITE_API_URL` is empty: requests go to `/api/...` and the dev server proxies
  them to the local Worker on `127.0.0.1:8787`.
- Cache and security headers for the deployed SPA are in `public/_headers`.
