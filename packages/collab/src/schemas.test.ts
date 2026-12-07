import { describe, expect, it } from "vite-plus/test";
import { parseClientMessage, parseServerMessage, PageOpSchema } from "./schemas";
import {
  MAX_NODE_DEPTH,
  MAX_NODES_PER_PAYLOAD,
  MAX_OPS_PER_MESSAGE,
  MAX_STRING_CHARS,
} from "./limits";
import { createRng, type Rng } from "./testing/rng";
import { randomPlainValue } from "./testing/gen";

const UUID = "123e4567-e89b-42d3-a456-426614174000";
const PAGE = "page:cmabc123";
const THEME = "theme:brand";

const okClient = (value: unknown) => parseClientMessage(value);
const okServer = (value: unknown) => parseServerMessage(value);

/** A linear chain of `levels` nodes (root is level 1). */
function chain(levels: number, rng: Rng): Record<string, unknown> {
  let node: Record<string, unknown> = { id: rng.uuid(), type: "Box" };
  for (let i = 1; i < levels; i += 1) node = { id: rng.uuid(), type: "Box", children: [node] };
  return node;
}

describe("client messages: valid", () => {
  it("accepts subscribe, unsubscribe and sync for page and theme keys", () => {
    for (const type of ["subscribe", "unsubscribe", "sync"]) {
      expect(okClient({ type, doc: PAGE }).ok).toBe(true);
      expect(okClient({ type, doc: THEME }).ok).toBe(true);
    }
  });

  it("accepts page ops and theme ops under the matching key", () => {
    const page = okClient({
      type: "ops",
      doc: PAGE,
      ops: [
        {
          id: "o1",
          op: { t: "node.insert", parentId: null, index: 0, node: { id: UUID, type: "Box" } },
        },
        { id: "o2", op: { t: "node.props", nodeId: UUID, set: { color: "red" }, unset: ["size"] } },
        { id: "o3", op: { t: "node.move", nodeId: UUID, parentId: null, index: 2 } },
      ],
    });
    expect(page.ok).toBe(true);
    const theme = okClient({
      type: "ops",
      doc: THEME,
      ops: [{ id: "t1", op: { t: "theme.set", path: ["colors", "brand"], value: "#fff" } }],
    });
    expect(theme.ok).toBe(true);
  });

  it("accepts a presence update", () => {
    expect(
      okClient({
        type: "presence",
        state: {
          location: { kind: "page", id: "p1" },
          cursor: { x: 0.5, y: 120 },
          selection: [UUID],
          activity: "typing",
        },
      }).ok,
    ).toBe(true);
  });

  it("keeps the settings key on a page.settings op even when the wire omits it", () => {
    const parsed = PageOpSchema.safeParse({ t: "page.settings" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect("settings" in parsed.data).toBe(true);
  });
});

describe("client messages: invalid", () => {
  it("rejects a non-object, an unknown type and an unknown doc key", () => {
    expect(okClient("ops").ok).toBe(false);
    expect(okClient({ type: "explode", doc: PAGE }).ok).toBe(false);
    expect(okClient({ type: "subscribe", doc: "project:1" }).ok).toBe(false);
    expect(okClient({ type: "ops", doc: "project:1", ops: [] }).ok).toBe(false);
  });

  it("rejects ops whose kind does not match the doc key", () => {
    expect(
      okClient({
        type: "ops",
        doc: PAGE,
        ops: [{ id: "t1", op: { t: "theme.replace", json: {} } }],
      }).ok,
    ).toBe(false);
    expect(
      okClient({
        type: "ops",
        doc: THEME,
        ops: [{ id: "o1", op: { t: "node.remove", nodeId: UUID } }],
      }).ok,
    ).toBe(false);
  });

  it("rejects an empty or oversized ops message", () => {
    expect(okClient({ type: "ops", doc: PAGE, ops: [] }).ok).toBe(false);
    const many = Array.from({ length: MAX_OPS_PER_MESSAGE + 1 }, (_, i) => ({
      id: `o${i}`,
      op: { t: "node.remove", nodeId: UUID },
    }));
    expect(okClient({ type: "ops", doc: PAGE, ops: many }).ok).toBe(false);
    expect(okClient({ type: "ops", doc: PAGE, ops: many.slice(0, MAX_OPS_PER_MESSAGE) }).ok).toBe(
      true,
    );
  });

  it("rejects a node insert with a non-uuid id (the server's page schema)", () => {
    const result = okClient({
      type: "ops",
      doc: PAGE,
      ops: [
        {
          id: "o1",
          op: {
            t: "node.insert",
            parentId: null,
            index: 0,
            node: { id: "not-a-uuid", type: "Box" },
          },
        },
      ],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a node tree deeper than the depth limit, and accepts one at the limit", () => {
    const rng = createRng(1);
    const at = (levels: number) =>
      okClient({
        type: "ops",
        doc: PAGE,
        ops: [
          {
            id: "o1",
            op: { t: "node.insert", parentId: null, index: 0, node: chain(levels, rng) },
          },
        ],
      });
    expect(at(MAX_NODE_DEPTH).ok).toBe(true);
    const deeper = at(MAX_NODE_DEPTH + 1);
    expect(deeper.ok).toBe(false);
    if (!deeper.ok) expect(deeper.error).toContain("deeper than");
  });

  it("rejects an op payload with more nodes than the limit", () => {
    const rng = createRng(2);
    const wide = (count: number) => ({
      id: rng.uuid(),
      type: "Stack",
      children: Array.from({ length: count - 1 }, () => ({ id: rng.uuid(), type: "Box" })),
    });
    const at = (count: number) =>
      okClient({
        type: "ops",
        doc: PAGE,
        ops: [{ id: "o1", op: { t: "node.insert", parentId: null, index: 0, node: wide(count) } }],
      });
    expect(at(MAX_NODES_PER_PAYLOAD).ok).toBe(true);
    expect(at(MAX_NODES_PER_PAYLOAD + 1).ok).toBe(false);
  });

  it("rejects a string longer than the string limit inside props, meta and theme values", () => {
    const long = "x".repeat(MAX_STRING_CHARS + 1);
    const insert = okClient({
      type: "ops",
      doc: PAGE,
      ops: [
        {
          id: "o1",
          op: {
            t: "node.insert",
            parentId: null,
            index: 0,
            node: { id: UUID, type: "Text", props: { text: long } },
          },
        },
      ],
    });
    expect(insert.ok).toBe(false);
    const props = okClient({
      type: "ops",
      doc: PAGE,
      ops: [{ id: "o2", op: { t: "node.props", nodeId: UUID, set: { text: long } } }],
    });
    expect(props.ok).toBe(false);
    const theme = okClient({
      type: "ops",
      doc: THEME,
      ops: [{ id: "t1", op: { t: "theme.set", path: ["fontFamily"], value: long } }],
    });
    expect(theme.ok).toBe(false);
    const okLen = okClient({
      type: "ops",
      doc: PAGE,
      ops: [
        {
          id: "o3",
          op: { t: "node.props", nodeId: UUID, set: { text: "x".repeat(MAX_STRING_CHARS) } },
        },
      ],
    });
    expect(okLen.ok).toBe(true);
  });

  it("rejects an out-of-range cursor and a malformed presence state", () => {
    expect(
      okClient({
        type: "presence",
        state: { location: { kind: "project" }, cursor: { x: 2, y: 0 }, selection: [] },
      }).ok,
    ).toBe(false);
    expect(
      okClient({
        type: "presence",
        state: { location: { kind: "nowhere" }, cursor: null, selection: [] },
      }).ok,
    ).toBe(false);
  });

  it("returns a one-line error with the path of the first problem", () => {
    const result = okClient({
      type: "ops",
      doc: PAGE,
      ops: [{ id: "", op: { t: "node.remove", nodeId: UUID } }],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).not.toContain("\n");
      expect(result.error.length).toBeGreaterThan(0);
    }
  });
});

describe("server messages", () => {
  it("accepts snapshot, ops, reject, peer events, presence and error", () => {
    const peer = {
      clientId: "c1",
      userId: "u1",
      name: "Ada",
      avatarUrl: null,
      color: "#E03131",
      role: "editor",
    };
    expect(okServer({ type: "snapshot", doc: PAGE, version: 3, state: { nodes: [] } }).ok).toBe(
      true,
    );
    expect(
      okServer({ type: "snapshot", doc: THEME, version: 0, state: { json: { a: 1 } } }).ok,
    ).toBe(true);
    expect(
      okServer({
        type: "ops",
        doc: PAGE,
        fromVersion: 3,
        clientId: "c1",
        ops: [{ id: "o1", op: { t: "node.remove", nodeId: UUID } }],
      }).ok,
    ).toBe(true);
    expect(okServer({ type: "reject", doc: PAGE, ids: ["o1"], reason: "duplicate" }).ok).toBe(true);
    expect(okServer({ type: "peer.join", peer }).ok).toBe(true);
    expect(okServer({ type: "peer.leave", clientId: "c1" }).ok).toBe(true);
    expect(
      okServer({
        type: "presence",
        clientId: "c1",
        state: { location: { kind: "theme", id: "t" }, cursor: null, selection: [] },
      }).ok,
    ).toBe(true);
    expect(okServer({ type: "error", code: "bad", message: "nope" }).ok).toBe(true);
    expect(
      okServer({
        type: "welcome",
        self: peer,
        peers: [{ ...peer, clientId: "c2", state: null, isAgent: true }],
      }).ok,
    ).toBe(true);
  });

  it("rejects a snapshot whose state does not match its doc kind", () => {
    expect(okServer({ type: "snapshot", doc: PAGE, version: 0, state: { json: {} } }).ok).toBe(
      false,
    );
    expect(okServer({ type: "snapshot", doc: THEME, version: 0, state: { nodes: [] } }).ok).toBe(
      false,
    );
  });

  it("rejects a negative version and unknown server types", () => {
    expect(okServer({ type: "snapshot", doc: PAGE, version: -1, state: { nodes: [] } }).ok).toBe(
      false,
    );
    expect(okServer({ type: "teleport" }).ok).toBe(false);
  });

  it("does not apply per-op limits to snapshots (a large page can still be loaded)", () => {
    const rng = createRng(3);
    const nodes = Array.from({ length: MAX_NODES_PER_PAYLOAD + 5 }, () => ({
      id: rng.uuid(),
      type: "Box",
    }));
    expect(okServer({ type: "snapshot", doc: PAGE, version: 9, state: { nodes } }).ok).toBe(true);
  });
});

describe("parsers never throw", () => {
  it("returns a result for 5 000 random JSON values, client and server", () => {
    const rng = createRng(99);
    for (let i = 0; i < 5000; i += 1) {
      const value = randomPlainValue(rng, 0);
      expect(() => parseClientMessage(value)).not.toThrow();
      expect(() => parseServerMessage(value)).not.toThrow();
    }
  });

  it("returns an error (not an exception) for absurdly deep input", () => {
    let deep: unknown = { type: "sync", doc: PAGE };
    for (let i = 0; i < 2000; i += 1) deep = { wrap: deep };
    const result = parseClientMessage(deep);
    expect(result.ok).toBe(false);
  });
});
