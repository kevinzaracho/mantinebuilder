# Phase 2 · Realtime in the editor (sync + presence UI)

Read `docs/v5/README.md`, `docs/v5/04-collab-core.md` (protocol, `DocSync`, diffs, undo rebase)
and `docs/v5/05-realtime-server.md` first. The server room exists at
`GET /api/projects/:projectId/room` (WebSocket).

**You own:** `apps/client/src/features/collab/**` (new) and the integration points in the page
editor (`apps/client/src/features/pages/store/pageEditorStore.ts`, the page editor components,
the canvas bridge in `apps/client/src/features/editor/page/iframe/**` and
`packages/renderer/src/canvas-bridge.ts`), the theme editor store/components, the project
header/editor headers (avatar stack), and i18n keys in a new `collab` namespace (en + es).
Do not touch sharing (`features/sharing`) or AI (`features/ai`) code.

## Connection

- `RoomProvider` per open **remote** project (not for local/guest projects): one WebSocket via
  `partysocket` (latest; reconnecting, backoff) to the room URL. Build the URL from the API base:
  empty `VITE_API_URL` → same origin (`wss://<host>/api/...`, the Vite dev proxy has `ws: true`).
- A zustand `collabStore`: connection status (`connecting | online | offline`), `self`, `peers`
  (with presence), and per-doc `DocSync` instances. Parse every server message with
  `parseServerMessage`; ignore invalid ones (log in dev).
- On (re)connect: resubscribe to open docs; after each `snapshot` resend
  `unsentAfterReconnect()`; handle `reject` (drop pending, toast for non-duplicate reasons);
  `needsResync` → send `sync`. Heartbeat: send `{"type":"ping"}` every 25 s.
- Status chip in the editor header: "Live", "Connecting…", "Offline — changes will sync", with
  pending-op count; replaces the old save indicator for remote projects.

## Canvas handshake bug (fix first)

The canvas sometimes never loads: `IframeCanvas` sends `CANVAS_INIT` on the iframe `load` event,
but `CanvasRenderer` registers its listener in a React effect that can run later, so the message
is lost and the spinner never ends. Make the iframe announce `CANVAS_HELLO` once its listener is
registered and have the parent answer with `CANVAS_INIT` (idempotent; also after iframe reloads
and HMR), with a timeout → retry → visible error state. Add a test for the handshake.

## Page editor sync

- When a remote page opens: subscribe `page:<id>`; the first `snapshot` loads the store
  (`setCurrentPage`-like, not dirty). Show the canvas only after it arrives (skeleton meanwhile).
- **Local edits:** add a store subscription/middleware that, for every local change of
  `nodesJson` or `canvasSettings`, computes `diffPageDoc(prev, next)` and sends
  `DocSync.local(ops)`. Skip when the change came from a remote apply (use a flag).
  Drag previews / hover previews must not emit ops (only committed changes).
- **Remote ops:** set the store to `DocSync.displayed` with the remote flag, keep the selection
  if the node still exists, and rebase the zundo history with `rebaseSnapshots` on past and future
  states so undo/redo only revert the local user's own changes.
- Remote projects stop using the REST autosave/draft flow while the room is online (the room
  persists). Keep REST for local projects and as an explicit fallback when the room is offline for
  more than 10 s (then save as today and let the server notify the room).
- Viewers: never send ops; editing UI disabled (coordinate with the existing role checks).

- Normalize both sides with `normalizePageDoc` before `diffPageDoc`, and send ops in chunks of
  at most 200 per message (the protocol limit).

## Theme editor sync

Same pattern with `theme:<id>`, `diffThemeDoc`, and the theme store (`updateThemeData` /
`setThemeData`). Preview overrides (hover previews) never emit ops.

## Presence UI (make it feel like Figma)

- Send presence (throttled 50 ms): location (project/page/theme), cursor, selection, activity.
- **Avatar stack** in the editor and project headers: peers in the project, colored ring in their
  color, tooltip with name + where they are, overflow "+N". Click → **follow** that user (navigate
  to their location; while following, the canvas scrolls to their cursor/selection; any local
  interaction stops following; a colored frame around the canvas shows you are following).
- **Live cursors** over the canvas: the iframe reports pointer position (extend the canvas
  bridge postMessage protocol); convert to `{ x: 0..1 of canvas width, y: px from page top }`;
  render other users' cursors as an arrow + name label in their color in an overlay above the
  iframe, with smooth CSS interpolation; hide on leave/idle (5 s).
- **Remote selections:** colored outline + name tag around nodes other users selected on the
  canvas (extend the bridge so the iframe can report rects for a list of node ids and keep them
  updated on scroll/resize/changes), and colored dots next to those nodes in the layer tree.
- Small avatars next to pages/themes in the project sidebar showing who is there.
- Subtle notifications on join/leave (grouped, can be turned off in settings).
- Everything keyboard and screen-reader friendly (`aria-live` polite announcements for joins).

## Tests

- Unit tests for the store ↔ DocSync bridge with a fake transport: local change → ops sent;
  remote ops → store updated; undo after a remote op keeps the remote change; viewer never sends.
- A two-client test with an in-memory fake room (`RoomDocState` from `@mantinebuilder/collab`) proving
  both editors' stores converge after random concurrent edits.
- Component tests for the avatar stack and cursor overlay rendering.

## Verification

`pnpm exec vp check` clean for your files, `pnpm exec vp test` green,
`pnpm --filter @mantinebuilder/client build` OK. Then a manual run if possible (two browser tabs on the
same page) and describe what you saw. Report real counts.
