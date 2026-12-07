# Phase 2 · Realtime server (Durable Object `ProjectRoom`)

Read `docs/v5/README.md` and `docs/v5/04-collab-core.md` (protocol + `RoomDocState`) first.
`@mantinebuilder/collab` is merged and tested; build on it, do not re-implement it.

**You own:** `apps/server/src/realtime/**` (new), `apps/server/src/lib/room-notify.ts`
(implement it), the Durable Object binding/migration in `apps/server/wrangler.jsonc`, the export
of the DO class in `apps/server/src/index.ts`, the room route registration in
`apps/server/src/app.ts`, the `notifyRoom` calls inside existing page/theme REST handlers
(`apps/server/src/routes/pages/**` and the theme handlers under `apps/server/src/routes/projects/**`), and `apps/server/test/realtime*.test.ts`.

## Design

- One Durable Object per project: `env.ROOMS.idFromName(projectId)`. SQLite-backed class
  (`"migrations": [{ "tag": "v1", "new_sqlite_classes": ["ProjectRoom"] }]`) so it runs on
  Workers Free.
- **Route** `GET /api/projects/:projectId/room` (WebSocket upgrade). The Worker authenticates the
  session cookie, checks membership and role, then forwards the request to the DO stub with a
  trusted header `X-Mantinebuilder-Peer` (JSON `{ userId, name, avatarUrl, role }`). Strip any incoming
  `X-Mantinebuilder-*` headers first. Non-members → 403; missing upgrade header → 426.
- **Hibernation API** only: `this.ctx.acceptWebSocket(server, [userId])`,
  `ws.serializeAttachment({ clientId, peer, subscriptions, presence })`,
  `webSocketMessage`, `webSocketClose`, `webSocketError`, and
  `ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'))`.
  Never keep timers that prevent hibernation.
- On connect: assign `clientId` (random), color via `colorForUser`, send `welcome` (self + peers
  with their last presence from attachments), broadcast `peer.join`.
- Messages (validate with `parseClientMessage`, reject oversized frames > 512 KB):
  - `subscribe` → load the doc if needed (from D1: page `nodesJson` + `settings`, theme `json`;
    the doc must belong to this project, else `error`), send `snapshot`. Apply
    `migratePageNodesToV9` when loading pages. Keep `RoomDocState` per doc in memory.
  - `ops` → viewers get `reject`; otherwise `applyBatch`, broadcast an `ops` message (with the
    sender's `clientId`, accepted ops only, `fromVersion`) to every socket subscribed to that
    doc **including the sender** (that is the sender's ack). Duplicates (ops resent after a
    reconnect that were already applied) are answered to the sender only with
    `reject { ids, reason: "duplicate" }`, so the client drops them from `pending` (their effect
    is already in the snapshot it received on resubscribe). Schedule a flush.
  - `sync` → `snapshot`. `presence` → store in attachment, broadcast to others (throttle per
    socket server-side to ≥ 30 ms). `unsubscribe` → update attachment.
- **Versions** survive hibernation: persist `version` per doc in DO storage on every flush and
  restore it when the doc is reloaded; if the in-memory doc is gone after hibernation, reload
  it from D1 with the persisted version.
- **Flush** with a DO alarm: after ops, `setAlarm(now + 2000)` if none is set; the alarm writes
  every dirty doc to D1 (page `nodesJson`/`settings`/`updatedAt`, theme `json`/`updatedAt`,
  project `updatedAt`) in one `db.batch`, plus a history snapshot following the server's existing
  throttle rule (≥ 5 min since the last snapshot), then `markClean`. Also flush immediately when
  the last socket of the room closes.
- **`room-notify.ts`** (`notifyRoom(env, projectId, event)`): calls the DO over its fetch
  handler (`https://room/notify`) for:
  - `{ kind: "doc-changed", doc }` after REST writes that change a doc (page update, restore,
    theme edit/restore): reload from D1, bump version, broadcast `snapshot` to subscribers.
  - `{ kind: "doc-deleted", doc }` (page/theme delete): broadcast
    `error { code: "DOC_DELETED" }` with the doc key in the message and drop it.
  - `{ kind: "members-changed" }`: re-check each connected user's role in D1; close sockets of
    users who lost access (code 4003), update roles in attachments, broadcast fresh `welcome`
    data via `peer.join` for changed peers.
  Add the `notifyRoom` calls in the existing page/theme REST handlers (run them with
  `executionCtx.waitUntil`).
- Free-plan friendly: no per-op D1 writes, no polling, hibernation-friendly.

## Integration notes from `@mantinebuilder/collab` (must follow)

- Run `normalizePageDoc` on every page doc loaded from D1 before creating its `RoomDocState`
  (editor state may contain `props: {}` / `children: []`, which breaks exact diffs).
- Use a large dedupe window (`dedupeWindow: 10_000`) per doc: a resend older than the window
  would be applied twice.
- Answer duplicates with `reject { reason: "duplicate" }` (the client drains pending with it).
- Clients send at most 200 ops per message; reject bigger batches with `error`.

## Tests

Run the real Worker with its DO in workerd for these tests (wrangler `unstable_startWorker` or
Miniflare with the built script — pick what works with Vite+'s Vitest 5; check the docs) and
connect real WebSockets:
- auth: anonymous → 401, non-member → 403, viewer connects;
- two editors subscribe to the same page: ops from A reach B and A (ack), versions consistent;
- viewer ops → `reject`;
- presence relay; join/leave events;
- flush writes to D1 (trigger the alarm or close all sockets) and a reconnecting client gets the
  persisted state and version;
- REST update → `doc-changed` → subscribers get a new snapshot;
- page delete → `DOC_DELETED`;
- member removed → socket closed with 4003.

## Verification

`pnpm --filter @mantinebuilder/server test` all green, `pnpm exec vp check` clean for your files,
`wrangler deploy --dry-run` succeeds (report bundle size). Report real counts.
