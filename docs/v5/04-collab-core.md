# Phase 1b · Realtime collaboration core (`@mantinebuilder/collab`)

Read `docs/v5/README.md` first.

**You own:** the new package `packages/collab/**` only. Read anything else, change nothing else.
The Durable Object (server) and the editor integration (client) are built later on top of this
package by other engineers, so the API below is a contract: keep names and shapes.

## Why

Mantine Builder becomes multiplayer, Figma style: several people (and Claude) edit the same page or
theme at once and see each other live. Documents are JSON:

- **Page doc:** `{ nodes: PageNode[]; settings?: PageSettings }` (`PageNode` from
  `packages/shared/src/schemas/pages.ts`: `{ id, type, props?, children?, meta? }`; some props
  hold a nested `PageNode` — "slot props" like `leftSection`, see
  `packages/renderer/src/page-renderer.tsx` `isSlotValue`/`isPageNode`, and the tree helpers in
  `apps/client/src/features/pages/store/pageEditorStore.ts`).
- **Theme doc:** `{ json: MantineThemeOverride }` (plain JSON object).

Model (Replicache-style server reconciliation, no CRDT): the server (a Durable Object) holds the
authoritative doc and a version number, applies operations in arrival order and broadcasts them.
Each client keeps `confirmed` state + a queue of `pending` local ops; what the user sees is
`confirmed` with `pending` re-applied on top. Because ops are **id-based and deterministic**, all
clients converge to the server state.

The editor stores mutate whole trees today. Instead of rewriting them, the integration will
**diff** the tree before/after each local change into ops. So the diff must be exact.

## API (all pure TypeScript; no DOM, no React; runs in browsers, Workers and Node)

```ts
// types.ts
export type DocKey = `page:${string}` | `theme:${string}`;
export interface PageDoc { nodes: PageNode[]; settings?: PageSettings }
export interface ThemeDoc { json: Record<string, unknown> }

export type PageOp =
  | { t: "node.insert"; parentId: string | null; index: number; node: PageNode } // subtree
  | { t: "node.remove"; nodeId: string }
  | { t: "node.move"; nodeId: string; parentId: string | null; index: number }
  | { t: "node.props"; nodeId: string; set?: Record<string, unknown>; unset?: string[] }
  | { t: "node.meta"; nodeId: string; set?: Record<string, unknown>; unset?: string[] }
  | { t: "node.type"; nodeId: string; type: string }
  | { t: "page.settings"; settings: PageSettings | undefined }
  | { t: "page.replace"; nodes: PageNode[] };
export type ThemeOp =
  | { t: "theme.set"; path: (string | number)[]; value?: unknown } // value undefined → delete key
  | { t: "theme.replace"; json: Record<string, unknown> };
export type AnyOp = PageOp | ThemeOp;
export interface OpEnvelope<O = AnyOp> { id: string; op: O } // id: unique per client op
```

### Page ops — `page-ops.ts`
- `applyPageOp(doc, op): PageDoc` and `applyPageOps(doc, ops)`. **Never mutate inputs**
  (structural sharing is fine: copy only the changed path).
- Node lookup covers `children` trees **and** nodes stored in slot props (a prop value that is a
  `PageNode` with an `id`). `parentId: null` means the root list. Inserting/moving into slots is
  done with `node.props` (the slot prop value is a node), not `node.insert`.
- Total, deterministic, no exceptions on bad input: an op whose target does not exist, an insert
  whose node id already exists anywhere, a move into itself/its own descendant → **no-op**
  (return the same doc object). Indexes are clamped to `[0, length]`. `node.move` to the same
  parent with an index computed **after removing** the node from its current position.
- `findNode(doc, id)`, `findParent(doc, id)` (returns `{ parentId, index, slot?: string }`),
  `collectIds(nodes)` helpers exported.

### Page diff — `page-diff.ts`
- `diffPageDoc(before: PageDoc, after: PageDoc): PageOp[]` such that
  `applyPageOps(before, diffPageDoc(before, after))` deep-equals `after` for **any** two valid
  docs. Algorithm: (1) remove top-most nodes missing from `after` (tree children only; slot-held
  nodes are compared as prop values); (2) walk `after` in pre-order; for each parent list, fix
  positions left to right with `node.move` (node exists elsewhere) or `node.insert` (new node:
  insert the whole subtree when none of its ids exist in the working doc, otherwise insert a
  shell without children and let the walk fill them); apply each op to a working copy as you go;
  (3) `node.type`, `node.props` (`set` changed/added keys by deep equality, `unset` removed keys)
  and `node.meta` diffs; (4) `page.settings` if changed. Emit the minimal reasonable op list
  (unchanged docs → `[]`).

### Theme ops — `theme-ops.ts`
- `applyThemeOp(doc, op)`, `applyThemeOps`. `theme.set` creates intermediate objects as needed;
  `value: undefined` deletes the key (and prunes nothing else). Arrays are treated as values
  (set as a whole), never merged.
- `diffThemeDoc(before, after): ThemeOp[]` with the same round-trip guarantee (recurse into plain
  objects; arrays and primitives become `theme.set` of the whole value).

### Generic
- `applyOp(doc, op)` dispatching on `op.t` prefix; `docKind(key: DocKey)`.
- `isPageOp` / `isThemeOp` guards.

### Validation — `schemas.ts` (zod 4, the version used in the repo)
Zod schemas for every op, envelope, doc and protocol message below, with limits: max node depth
40, max 2 000 nodes per insert, max 200 ops per message, string props ≤ 20 000 chars. Export
`parseClientMessage(json: unknown)` and `parseServerMessage(json: unknown)` returning
`{ ok: true, value } | { ok: false, error }`.

### Protocol — `protocol.ts` (WebSocket, JSON text frames)
```ts
export interface Peer { clientId: string; userId: string; name: string; avatarUrl: string | null;
  color: string; role: "owner" | "editor" | "viewer"; isAgent?: boolean }
export interface PresenceState {
  location: { kind: "project" } | { kind: "page"; id: string } | { kind: "theme"; id: string };
  cursor: { x: number; y: number } | null;   // x: 0..1 of canvas width, y: px from page top
  selection: string[];                        // node ids
  activity?: "idle" | "editing" | "typing" | "generating";
}
export type ClientMessage =
  | { type: "subscribe"; doc: DocKey } | { type: "unsubscribe"; doc: DocKey }
  | { type: "ops"; doc: DocKey; ops: OpEnvelope[] }
  | { type: "sync"; doc: DocKey }
  | { type: "presence"; state: PresenceState };
export type ServerMessage =
  | { type: "welcome"; self: Peer; peers: (Peer & { state: PresenceState | null })[] }
  | { type: "snapshot"; doc: DocKey; version: number; state: PageDoc | ThemeDoc }
  | { type: "ops"; doc: DocKey; fromVersion: number; ops: OpEnvelope[]; clientId: string }
  | { type: "reject"; doc: DocKey; ids: string[]; reason: string }
  | { type: "peer.join"; peer: Peer } | { type: "peer.leave"; clientId: string }
  | { type: "presence"; clientId: string; state: PresenceState }
  | { type: "error"; code: string; message: string };
```
`fromVersion` is the doc version **before** the first op of the batch; after applying the batch
the version is `fromVersion + ops.length`.

### Client sync state — `sync.ts`
```ts
export class DocSync<D, O extends AnyOp> {
  constructor(opts: { apply: (doc: D, op: O) => D; createId?: () => string });
  readonly ready: boolean;                 // false until first snapshot
  get confirmed(): D; get displayed(): D; get version(): number; get pending(): readonly OpEnvelope<O>[];
  loadSnapshot(state: D, version: number): void;          // replaces confirmed, keeps pending
  local(ops: O[]): OpEnvelope<O>[];                        // queue + return envelopes to send
  receiveOps(msg: { fromVersion: number; ops: OpEnvelope<O>[]; clientId: string }, selfClientId: string):
    { applied: boolean; needsResync: boolean; remoteOps: O[] };
  reject(ids: string[]): void;                              // drop pending ops
  unsentAfterReconnect(): OpEnvelope<O>[];                  // pending to resend after a reconnect
  subscribe(listener: (displayed: D) => void): () => void;
}
```
Rules: on `receiveOps`, if `fromVersion !== version` → do nothing, return `needsResync: true`.
Otherwise apply every op to `confirmed` in order; ops whose envelope id is in `pending` (and
`clientId === selfClientId`) are acknowledged and removed from `pending`; then recompute
`displayed = pending.reduce(apply, confirmed)` and notify. `remoteOps` returns the ops that came
from other clients (the integration needs them to rebase undo history).

### Undo history rebase — `undo.ts`
`rebaseSnapshots<D, O>(snapshots: D[], ops: O[], apply): D[]` applies remote ops to each stored
snapshot so that undo/redo only reverts the local user's own changes.

### Presence helpers — `presence.ts`
`colorForUser(userId): string` (deterministic, 12-color palette with good contrast on dark and
light), `throttle(fn, ms)`, `initials(name)`.

### Server room core — `room.ts` (pure, used by the Durable Object later)
```ts
export class RoomDocState<D, O extends AnyOp> {
  constructor(opts: { apply: (doc: D, op: O) => D; state: D; version?: number; dedupeWindow?: number });
  get state(): D; get version(): number; readonly dirty: boolean;
  applyBatch(clientId: string, ops: OpEnvelope<O>[]): { fromVersion: number; accepted: OpEnvelope<O>[]; duplicates: string[] };
  markClean(): void;
}
```
Dedupe: remember the last N (`dedupeWindow`, default 1 000) `clientId:opId` pairs and skip
duplicates (clients resend pending ops after reconnecting).

## Tests (Vitest via `import { describe, it, expect } from "vite-plus/test"`)

- Unit tests for every op type, including slot-held nodes and every no-op case.
- **Property tests** with a seeded PRNG (write a small one, no deps): generate random trees and
  random edits (insert/remove/move/props/meta/type, slot props, settings) — at least 2 000 cases:
  `applyPageOps(a, diffPageDoc(a, b))` equals `b`; same for theme docs.
- **Convergence simulation:** one `RoomDocState` + 3 `DocSync` clients exchanging messages
  through a simulated network with random delays and random interleavings of local edits; after
  delivering everything, every client's `displayed` equals the room `state`. Include
  reconnect-and-resend and a forced resync. Run ≥ 200 seeded scenarios.
- Determinism and no-mutation tests (deep-freeze inputs).
- Schema tests: valid messages pass, oversized/invalid ones fail.

## Package setup

`package.json` (`@mantinebuilder/collab`, private, `type: module`, exports `./src/index.ts` like the
other internal packages, exact versions; deps: `zod` (same version as `packages/shared`),
`@mantinebuilder/shared` (`workspace:*`); devDeps: `vite-plus` latest), `tsconfig.json` TypeScript 7
compatible (no `baseUrl`, `moduleResolution: "bundler"`, explicit `types`), `vite.config.ts`
(`import { defineConfig } from "vite-plus"`, node environment), `README.md` explaining the model
and the API with a short example.

## Verification (paste real output in your report)

- `pnpm install` OK; `pnpm --filter @mantinebuilder/collab exec vp test` → all pass (counts, and the
  number of property/simulation cases).
- Type check passes.
