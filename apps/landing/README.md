# Mantine Builder landing

The marketing site: `https://example.com` (English) and `https://example.com/es` (Spanish).
Plain React and CSS, no UI library, one small router. The copy for both languages lives in
`src/i18n/messages.ts`; Spanish is typed against the English shape.

## Routes

- `/` English, or Spanish when the browser is Spanish and no language was chosen.
- `/es` Spanish.
- `/review` the feedback page the app links to after sign-out (posts to `POST /api/review`).

## Environment

| Variable | Used for | Default |
|---|---|---|
| `VITE_APP_URL` | "Start free" and "Open the app" links | `https://app.example.com` |
| `VITE_DOCS_URL` | Documentation link | `https://docs.example.com` |
| `VITE_API_URL` | API origin for the waitlist and review posts | empty (same-origin `/api`) |

## Development

```sh
pnpm --filter @mantinebuilder/landing dev        # VITE_API_DEV_TARGET defaults to 127.0.0.1:8787
pnpm --filter @mantinebuilder/landing test
pnpm --filter @mantinebuilder/landing build
```

The waitlist form posts `{ email, source: "landing-pricing" }` to `POST /api/plans/waitlist`.
