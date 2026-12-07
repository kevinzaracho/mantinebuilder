# Follow-ups collected while integrating

Server (after the toolchain/Mantine 9 branch is merged). Status is marked at the end of each item.

1. Apply `migratePageNodesToV9` in `apps/server/src/realtime/doc-store.ts` (`pageDocFromRow`)
   and wherever REST returns stored page nodes (pages get/list/history/preview).
   **Done** (`6cf51ea`): room load, `GET /api/pages/get`, history entries and `GET /api/preview/get`.
   Tests in `apps/server/test/pages/legacy-nodes.test.ts`.
2. Regenerate `apps/server/src/**/default-theme.json` from Mantine 9's `DEFAULT_THEME`
   (it is a Mantine 8.3.8 snapshot).
   **Done** (`b008e99`): `pnpm --filter @mantinebuilder/server run theme:default`
   (`apps/server/scripts/generate-default-theme.ts`). A test fails when the JSON drifts.
3. Move `ROOMS` (now module-augmented in `realtime/bindings.ts`) and the AI vars (local `AiEnv` in
   `routes/ai/config.ts`) into `src/env.ts`; regenerate `worker-configuration.d.ts`.
   **Done** (`b65134c`). `realtime/bindings.ts` is gone; `AiEnvVars` is a `Pick` of `Env`.
4. Project delete must `notifyRoom(..., { kind: "members-changed" })` (or a project-deleted
   event) so open sockets close.
   **Done** (`173b32f`): the delete notifies with `members-changed`, and sockets close with 4003.
5. Known race: a REST save during the room's 2 s unflushed window. Frontends must not REST-save
   while the room is online (client spec says so); consider a content check later.
   **Open** (not part of the integration pass).
6. Purge expired/accepted invitations in the daily cron; handle account deletion of a project
   owner (transfer to the oldest editor or soft-delete the project).
   **Done**: invitations (`800e101`), owner hand-over (`4f64367`). The hand-over goes to the
   longest-standing active editor (earliest membership). Deleted accounts are never chosen.
7. Record AI token usage (`AiUsage.inputTokens/outputTokens`) cheaply, e.g. from the final
   `message_delta` event via a tee in `waitUntil`.
   **Done** (`30e514a`): the stream is wrapped in a pull stream instead of `tee()`, so a client
   disconnect still cancels upstream. Usage is read from `message_start` and the last
   `message_delta` only. Measured at about 0.6 ms CPU per 550 KB stream (Node, not workerd).
8. Cloudflare setup for production: unique ratelimit namespace ids, `wrangler secret put`
   `ANTHROPIC_API_KEY`, `PASSWORD_PEPPER`, `MAILGUN_API_KEY`; domains in `wrangler.jsonc`.
   **Partly done**: `scripts/check-production-config.mjs` requires the three secrets, and
   `docs/deployment.md` lists every secret and namespace id. The D1 id, domains and the
   `REPLACE_WITH_` values still need the real production values.

Client (from the sharing UI run):
9. Viewer read-only mode in the page and theme editors (canvas, inspector, layers, theme
   controls disabled; "View only" badge already exists). → UX phase (U2/U3/U4).
10. Rioplatense review of all Spanish copy. → U6.
11. Theme editor headers `ThemeEditorHeader.tsx` / `ThemeEditorHeaderLocal.tsx` are unused. → U4.

Open after the final sweep (29/10):
12. ~50 icon-only buttons in inspector/theme controls flagged by a static scan (no accessible name).
13. Admin app has no i18n layer (English only).
14. Multi-select in the layers tree (`selectedNodeIds` in the store); drop from Insert onto the canvas.
15. Offline pending ops live in memory only.
16. Confirm live that the AI no longer narrates "the system instructs me" (prompt-only fix).
17. Ghost preview: slot-node replacements show no preview.
18. Server bundle includes the whole Anthropic SDK (405 KB gzip) — consider a slimmer import.
19. Unused locale keys left behind (`themeCreated`, `openInEditor`, `hotkeysSearch`, …).
20. Production values in `apps/server/wrangler.jsonc` (`REPLACE_WITH_*`, D1 id, domains).
