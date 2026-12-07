# @mantinebuilder/collab

Realtime collaboration core for Mantine Builder: pure TypeScript (no DOM, no React), so it runs in
browsers, Cloudflare Workers and Node. It holds the operation model, exact diffing, the wire
schemas, the client sync state machine, and the pure room state used by the Durable Object.

## Model

Documents are JSON: a page is `{ nodes, settings? }` and a theme is `{ json }`. Edits are
operations (ops) with ids, so they can be applied in any environment. There is no CRDT.

- **Server reconciliation (Replicache-style).** The server (a Durable Object, through
  `RoomDocState`) applies ops in arrival order and bumps the version by one per accepted op,
  then broadcasts them.
- **Client state.** `DocSync` keeps `confirmed` (the server state at `version`, built only from
  broadcast ops) and `pending` (local ops not yet acknowledged). What the user sees is `displayed`,
  which is `confirmed` with `pending` applied on top.
- **Determinism.** Ops are id-based and every apply is a pure function. All replicas converge to the
  room state as long as they apply the same ops in the same order.
- **Exact diffs.** The editor stores mutate whole trees. `diffPageDoc(before, after)` turns such a
  change into ops, and `applyPageOps(before, ops)` deep-equals `normalizePageDoc(after)`.

### Page nodes and slots

A node lives in one of three places: the root list, a `children` list, or a **slot**. A slot is a
prop whose value is itself a node (a plain object with string `id` and `type`), for example
`props.leftSection`. Lookups search slots as well as children. A node moves into a slot by
`node.props` with a node value. A node moves out of a slot with `node.move`.

### Canonical form

Documents are canonical when they have no `undefined` values, no empty `props`, `children` or
`meta` objects, and no keys beyond the PageNode fields. The applier always produces canonical
output, and the diff expects canonical input (`normalizePageDoc` makes any document canonical).

### Ops are total

`applyPageOp` never throws and never mutates. An op that cannot apply (missing target, duplicate
id, a move into its own subtree, malformed payload) returns the same doc object. Indexes are
clamped. A `node.move` index is computed after the node has been removed from its position.

## API

```ts
import {
  applyPageOps, diffPageDoc, DocSync, RoomDocState, applyPageOp, parseClientMessage,
} from "@mantinebuilder/collab";

// Server (Durable Object): authoritative state, dedupe of resent ops
const room = new RoomDocState({ apply: applyPageOp, state: { nodes: [] } });
const { accepted, duplicates, fromVersion } = room.applyBatch(clientId, envelopes);

// Client: local edit, then remote batches and acknowledgements
const sync = new DocSync({ apply: applyPageOp });
sync.loadSnapshot(snapshot.state, snapshot.version); // from a "snapshot" message
const envelopes = sync.local(diffPageDoc(sync.displayed, nextDoc)); // send these
sync.receiveOps({ fromVersion, ops, clientId }, selfClientId); // "ops" message
```

Modules: `page-ops` (apply, find, collect), `page-diff`, `theme-ops` (apply, diff), `ops` (generic
dispatch, `docKind`), `sync` (`DocSync`), `room` (`RoomDocState`), `undo` (`rebaseSnapshots`),
`presence` (colours, `throttle`, `initials`), `protocol` (message types), `schemas` (zod 4 wire
validation: `parseClientMessage`, `parseServerMessage`).

## Limits and protocol rules

- Node trees: depth at most 40, at most 2 000 nodes per op payload, strings in props or meta at most
  20 000 characters, at most 200 ops per message. The diff inserts a subtree in one op only when it
  has at most 500 nodes. Larger subtrees are inserted shell-first.
- A duplicate op (the same client id and op id seen before) is not applied again. The room answers
  it with `reject { reason: "duplicate" }`, and the client drops it from `pending`. This is correct
  because the op is already in the snapshot the client has.
- The dedupe window is bounded (1 000 pairs by default). A resend older than the window is applied
  again. The Durable Object should keep a larger window, or a per-client watermark, if needed.

## Tests

`pnpm --filter @mantinebuilder/collab exec vp test` runs the unit tests, the seeded property tests
(`page-diff.test.ts`, `theme-ops.test.ts`), and the convergence simulation
(`sync.convergence.test.ts`). Generators and the PRNG are in `src/testing/`.
