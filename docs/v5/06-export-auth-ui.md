# Phase 2 · Export UI, new auth protocol in the frontends, avatars

Read `docs/v5/README.md` first. Phase 1 is merged: `@mantinebuilder/codegen` exists, the API uses the
client-side KDF auth protocol (`packages/shared/src/auth/kdf.ts`, schemas in
`packages/shared/src/schemas/auth.ts` / `admin.ts`, server in `apps/server/src/routes/auth/**`
and `.../admin/**`), avatars are served from R2.

**You own:** `apps/auth/**`, `apps/admin/**` auth screens, the client's account/settings
screens that change password/email/avatar, `apps/client/src/features/export/**` (new) and its
mount points (page editor header/menu, theme editor header/menu, project menu), i18n keys in an
`export` namespace (en + es) and the auth/account namespaces. You may also add an `./auth`
export (`./src/auth/index.ts`) to `packages/shared/package.json` so frontends can import
`@mantinebuilder/shared/auth`.

## 1. Code export UI (client)

Use `@mantinebuilder/codegen`:
- **Export dialog** (page editor and theme editor; `Mod+E`): tabs "Page (TSX)", "Theme",
  "Project"; language toggle TSX/JSX; syntax highlighted code (`@mantine/code-highlight`, lazy
  loaded) with line numbers, copy button (with confirmation), download file, and a small
  "dependencies" list with an install command (`pnpm add ...`) that can be copied.
- **Project export**: "Download .zip" (theme + all pages of the project, `zipProject`) and
  "Open in StackBlitz" (`@stackblitz/sdk` latest, `openProject` with the generated files,
  `template: "node"`). Pass `resolveFontFamily` from the app's font registry.
- Works for local (guest) and remote projects. Large pages: generate in a Web Worker if it
  takes more than ~50 ms (measure), otherwise inline.
- Component tests for the dialog (renders code, copy, download triggers).

## 2. Auth frontends on the new protocol

The server never sees passwords now. Every form that sends a password must:
1. call `POST /api/auth/prelogin` (`/api/admin/auth/prelogin` for admin) for sign-in to get
   `{ salt, iterations }`, or `generateSalt()` + `PASSWORD_KDF.iterations` when setting a new
   password (sign-up, reset, change);
2. derive with `derivePasswordKey(password, salt, iterations)` (Web Crypto; show a short
   "Securing your password…" state, it takes ~0.5 s);
3. send the key fields defined in the shared schemas.
Handle `409 PASSWORD_RESET_REQUIRED` (legacy accounts) by moving the user to the reset-by-code
flow with an explanation. Move password strength validation to the client (min 10 chars, a
strength meter with clear hints; block very weak passwords). Applies to: auth app sign-up,
sign-in, forgot/reset, client account "change password", admin setup/sign-in/change/reset.
Easy sign-in (magic link) keeps working.

## 3. Avatars

Before upload, resize/crop in the browser to 256×256 WebP (canvas; fall back to PNG), max 1 MB,
with a crop preview (drag to position, zoom slider). Use the new `avatarUrl` values from the API.

## 4. Small robustness fixes (client, auth, admin, landing, preview)

- Add an app-level error boundary with a friendly recovery screen (reload / go home / report)
  and a canvas-level boundary so a broken component doesn't blank the editor.
- Replace direct `crypto.randomUUID()` calls with a helper that falls back to
  `crypto.getRandomValues` (dev over plain HTTP on non-localhost hosts lacks `randomUUID`).
- Make sure every app's links to other apps use the env URLs (dev: `*.mantinebuilder.test` ports), not
  hardcoded production URLs.

## Tests

Unit tests for every form's submit flow with mocked API (prelogin → derive → submit), for the
legacy 409 path, for the strength meter, avatar resize helper (jsdom canvas mock), export dialog.

## Verification

`pnpm exec vp check` clean for your files, `pnpm exec vp test` green, builds OK. Then run auth +
client + Worker locally and do a real sign-up (read the code from `/api/dev/emails`), sign-in,
change password, upload an avatar, export a page; describe the results. Report real counts.
