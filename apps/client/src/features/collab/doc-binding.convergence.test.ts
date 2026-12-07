/**
 * Two (and a viewer) editors against an in-memory room, with random edits, random interleavings
 * of the frames, dropped connections and reconnects. After everything is delivered, every editor
 * store must equal the room state. Each editor is a real RoomSession and DocBinding; only the
 * store is an in-memory object, because the page store is a singleton.
 */

import { describe, it, expect, beforeEach } from "vite-plus/test";
import {
  applyPageOp,
  diffPageDoc,
  jsonEqual,
  normalizePageDoc,
  type PageDoc,
  type PageNode,
  type PageOp,
  type DocKey,
} from "@mantinebuilder/collab";
import { DocBinding, type DocStoreAdapter } from "./doc-binding";
import { RoomSession } from "./room-session";
import { FakeRoom, type FakeConnection } from "./testing/fake-room";
import { useCollabStore } from "./collab-store";

const DOC: DocKey = "page:convergence";
const DEFAULT_BG = "#ffffff";

/** A tiny seeded PRNG (mulberry32), so every scenario replays exactly */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)] as T;
}

/** A UUID (version 4, RFC variant) from the PRNG. The schema requires UUID node ids. */
function uuid(rng: () => number): string {
  const hex = (digits: number) =>
    Array.from({ length: digits }, () => Math.floor(rng() * 16).toString(16)).join("");
  const variant = pick(["8", "9", "a", "b"], rng);
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
}

/** Every node with its sibling list (the arrays belong to `nodes`, so edits mutate them). */
function collect(nodes: PageNode[]): { node: PageNode; siblings: PageNode[] }[] {
  const out: { node: PageNode; siblings: PageNode[] }[] = [];
  const walk = (list: PageNode[]) => {
    for (const node of list) {
      out.push({ node, siblings: list });
      if (node.children) walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

/** One random, valid edit of a page document (returns a new document). */
function randomEdit(doc: PageDoc, rng: () => number, label: string, counter: number): PageDoc {
  const next = structuredClone(doc);
  const all = collect(next.nodes);
  const roll = rng();
  const newNode = (): PageNode => ({
    id: uuid(rng),
    type: "Text",
    props: { text: `${label} ${counter}` },
  });

  if (roll < 0.3 || all.length === 0) {
    if (rng() < 0.5 || all.length === 0) {
      next.nodes.splice(Math.floor(rng() * (next.nodes.length + 1)), 0, newNode());
    } else {
      const target = pick(all, rng).node;
      target.children = [...(target.children ?? []), newNode()];
    }
  } else if (roll < 0.45) {
    const target = pick(all, rng);
    target.siblings.splice(target.siblings.indexOf(target.node), 1);
  } else if (roll < 0.6) {
    const target = pick(all, rng);
    target.siblings.splice(target.siblings.indexOf(target.node), 1);
    next.nodes.splice(Math.floor(rng() * (next.nodes.length + 1)), 0, target.node);
  } else if (roll < 0.85) {
    const target = pick(all, rng).node;
    target.props = { ...target.props, text: `v${counter}` };
    if (rng() < 0.2) delete target.props.text;
  } else if (roll < 0.93) {
    pick(all, rng).node.type = pick(["Text", "Title"], rng);
  } else {
    next.settings = { canvas: { backgroundColor: pick(["#ffffff", "#000000", "#abcdef"], rng) } };
  }
  return next;
}

/** The store of one editor: a value with observers. */
class MemoryStore {
  doc: PageDoc;
  readonly listeners = new Set<() => void>();
  constructor(doc: PageDoc) {
    this.doc = doc;
  }
  /** A local change (what the UI does): the observers run after the write */
  change(doc: PageDoc): void {
    this.doc = doc;
    for (const listener of this.listeners) listener();
  }
}

function memoryAdapter(
  store: MemoryStore,
  canEdit: () => boolean,
): DocStoreAdapter<PageDoc, PageOp> {
  const normalize = (doc: PageDoc): PageDoc =>
    normalizePageDoc({
      nodes: doc.nodes,
      settings: {
        canvas: { backgroundColor: doc.settings?.canvas?.backgroundColor ?? DEFAULT_BG },
      },
    });
  return {
    apply: applyPageOp,
    diff: (before, after) => diffPageDoc(before, after),
    normalize,
    read: () => store.doc,
    write: (doc) => {
      store.doc = doc;
    },
    observe: (listener) => {
      store.listeners.add(listener);
      return () => store.listeners.delete(listener);
    },
    rebase: () => undefined,
    canEdit,
    onLocalSynced: () => undefined,
    onDeleted: () => undefined,
  };
}

interface Editor {
  name: string;
  userId: string;
  viewer: boolean;
  session: RoomSession;
  binding: DocBinding<PageDoc, PageOp>;
  store: MemoryStore;
  conn: FakeConnection | null;
  connections: number;
  counter: number;
}

const quiet = () => undefined;

function createEditor(room: FakeRoom<PageDoc, PageOp>, name: string, viewer: boolean): Editor {
  const store = new MemoryStore(room.room.state);
  const session = new RoomSession({
    setInterval: () => null,
    clearInterval: quiet,
    setTimeout: () => null,
    clearTimeout: quiet,
    log: quiet,
  });
  const binding = new DocBinding<PageDoc, PageOp>({
    docKey: DOC,
    session,
    adapter: memoryAdapter(store, () => !viewer),
    createId: () => `${name}-op-${crypto.randomUUID()}`,
  });
  const editor: Editor = {
    name,
    userId: `user-${name}`,
    viewer,
    session,
    binding,
    store,
    conn: null,
    connections: 0,
    counter: 0,
  };
  // The socket reads the editor's current connection when it sends
  session.attach({
    send: (text) => {
      editor.conn?.toServer.push(text);
    },
  });
  binding.attach();
  return editor;
}

function connect(room: FakeRoom<PageDoc, PageOp>, editor: Editor): void {
  editor.connections += 1;
  editor.conn = room.connect(
    `${editor.name}#${editor.connections}`,
    editor.userId,
    editor.viewer ? "viewer" : "editor",
  );
  editor.session.handleOpen();
}

function disconnect(room: FakeRoom<PageDoc, PageOp>, editor: Editor): void {
  if (!editor.conn) return;
  room.disconnect(editor.conn.id);
  editor.conn = null;
  editor.session.handleClose();
}

/** Delivers one queued frame, chosen at random among all connections. Returns false when idle. */
function deliverRandom(
  room: FakeRoom<PageDoc, PageOp>,
  editors: Editor[],
  rng: () => number,
): boolean {
  const moves: (() => void)[] = [];
  for (const editor of editors) {
    const conn = editor.conn;
    if (!conn) continue;
    if (conn.toServer.length > 0) moves.push(() => room.processNext(conn.id));
    if (conn.toClient.length > 0) {
      moves.push(() => {
        const frame = conn.toClient.shift();
        if (frame !== undefined) editor.session.handleMessage(frame);
      });
    }
  }
  if (moves.length === 0) return false;
  pick(moves, rng)();
  return true;
}

function runScenario(seed: number, steps: number) {
  const rng = mulberry32(seed);
  const room = new FakeRoom<PageDoc, PageOp>({
    docKey: DOC,
    state: { nodes: [], settings: { canvas: { backgroundColor: DEFAULT_BG } } },
    apply: applyPageOp,
  });
  const editors = [
    createEditor(room, "ana", false),
    createEditor(room, "beto", false),
    createEditor(room, "viewer", true),
  ];
  for (const editor of editors) connect(room, editor);

  const editorsOnly = editors.filter((editor) => !editor.viewer);
  const viewer = editors.find((editor) => editor.viewer) as Editor;
  let edits = 0;
  let drops = 0;
  /** Viewer edits that were not reverted at once (must stay 0) */
  let unreverted = 0;

  for (let step = 0; step < steps; step += 1) {
    const roll = rng();
    if (roll < 0.6) {
      if (!deliverRandom(room, editors, rng)) continue;
    } else if (roll < 0.9) {
      const editor = rng() < 0.15 ? viewer : pick(editorsOnly, rng);
      if (editor.conn) {
        editor.counter += 1;
        editor.store.change(randomEdit(editor.store.doc, rng, editor.name, editor.counter));
        edits += 1;
        // A viewer's edit is reverted at once: its store shows the room again
        const shown = editor.binding.displayed;
        if (
          editor.viewer &&
          shown !== null &&
          !jsonEqual(normalizePageDoc(editor.store.doc), shown)
        ) {
          unreverted += 1;
        }
      }
    } else {
      const editor = pick(editors, rng);
      if (editor.conn) {
        disconnect(room, editor);
        drops += 1;
      } else {
        connect(room, editor);
      }
    }
  }

  // Quiet down: reconnect everyone and deliver until nothing is in flight
  for (const editor of editors) if (!editor.conn) connect(room, editor);
  let guard = 0;
  while (deliverRandom(room, editors, rng)) {
    guard += 1;
    if (guard > 200_000) throw new Error(`scenario ${seed} did not settle`);
  }
  return { room, editors, edits, drops, unreverted };
}

function expectConverged(room: FakeRoom<PageDoc, PageOp>, editors: Editor[]): void {
  const roomState = normalizePageDoc(room.room.state);
  for (const editor of editors) {
    expect(editor.binding.pendingCount, `${editor.name} still has pending ops`).toBe(0);
    expect(normalizePageDoc(editor.store.doc), `${editor.name} store`).toEqual(roomState);
  }
}

describe("DocBinding convergence with an in-memory room", () => {
  beforeEach(() => {
    // The collab store is a singleton: each scenario starts from the same empty roster
    useCollabStore.getState().reset();
  });

  it("converges after one scenario with reconnects and a viewer", () => {
    const { room, editors, edits, drops, unreverted } = runScenario(1, 400);
    expect(edits).toBeGreaterThan(50);
    expect(drops).toBeGreaterThan(0);
    expect(room.room.version).toBeGreaterThan(0);
    expect(unreverted).toBe(0);
    expectConverged(room, editors);
  });

  it("converges in 60 seeded scenarios", () => {
    let scenarios = 0;
    for (let seed = 2; seed < 62; seed += 1) {
      const { room, editors, unreverted } = runScenario(seed, 300);
      expect(unreverted, `seed ${seed}: viewer edit not reverted`).toBe(0);
      expectConverged(room, editors);
      scenarios += 1;
    }
    expect(scenarios).toBe(60);
  });

  it("keeps the viewer's store equal to the room, whatever it tries", () => {
    const { room, editors, unreverted } = runScenario(99, 300);
    const viewer = editors.find((editor) => editor.viewer) as Editor;
    expect(unreverted).toBe(0);
    expect(viewer.binding.pendingCount).toBe(0);
    expect(normalizePageDoc(viewer.store.doc)).toEqual(normalizePageDoc(room.room.state));
  });
});
