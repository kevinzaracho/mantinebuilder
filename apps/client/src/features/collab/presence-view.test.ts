import { describe, it, expect, vi } from "vite-plus/test";
import type { Peer, PresenceState } from "@mantinebuilder/collab";
import type { PeerEntry } from "./collab-store";
import {
  claudeTagAnchor,
  createPeerNoticeBatcher,
  cursorToViewport,
  isCursorVisible,
  isGenerating,
  locationKey,
  peersAt,
  peersSelecting,
  presenceActivity,
  sortPeers,
} from "./presence-view";
import { CURSOR_IDLE_MS } from "./room-config";

describe("presenceActivity", () => {
  it("is idle, editing, or generating, and generating wins over editing", () => {
    expect(presenceActivity({ editing: false, generating: false })).toBe("idle");
    expect(presenceActivity({ editing: true, generating: false })).toBe("editing");
    expect(presenceActivity({ editing: false, generating: true })).toBe("generating");
    expect(presenceActivity({ editing: true, generating: true })).toBe("generating");
  });
});

describe("Claude presence", () => {
  it("marks a person whose presence says generating", () => {
    expect(isGenerating(entry("a", "Ana", onPage("p", { activity: "generating" })))).toBe(true);
    expect(isGenerating(entry("a", "Ana", onPage("p", { activity: "editing" })))).toBe(false);
    expect(isGenerating(entry("a", "Ana", null))).toBe(false);
  });

  it("anchors the tag at the visible pointer first", () => {
    const now = 5_000;
    const withCursor = entry(
      "a",
      "Ana",
      onPage("p", { activity: "generating", cursor: { x: 0.5, y: 300 }, selection: ["n1"] }),
      now,
    );
    const at = claudeTagAnchor(withCursor, {
      rects: { n1: { top: 10, left: 10 } },
      canvas: { width: 1000, scrollY: 100 },
      now,
    });
    expect(at).toEqual({ left: 500, top: 200 });
  });

  it("falls back to the first selected node on the canvas when the pointer is idle", () => {
    const idle = entry(
      "a",
      "Ana",
      onPage("p", {
        activity: "generating",
        cursor: { x: 0.5, y: 300 },
        selection: ["gone", "n2", "n3"],
      }),
      1_000,
    );
    const at = claudeTagAnchor(idle, {
      rects: { n2: { top: 40, left: 12 }, n3: { top: 90, left: 12 } },
      canvas: { width: 1000, scrollY: 0 },
      now: 1_000 + CURSOR_IDLE_MS + 1,
    });
    expect(at).toEqual({ left: 12, top: 40 });
  });

  it("gives no anchor when neither the pointer nor a selection is on the canvas", () => {
    const nowhere = entry("a", "Ana", onPage("p", { activity: "generating" }));
    expect(claudeTagAnchor(nowhere, { rects: {}, canvas: { width: 1, scrollY: 0 }, now: 1 })).toBe(
      null,
    );
  });
});

function peer(clientId: string, name: string): Peer {
  return {
    clientId,
    userId: `u-${clientId}`,
    name,
    avatarUrl: null,
    color: "#1C7ED6",
    role: "editor",
  };
}

function entry(
  clientId: string,
  name: string,
  state: PresenceState | null,
  updatedAt: number | null = 1_000,
): PeerEntry {
  return { peer: peer(clientId, name), state, updatedAt };
}

const onPage = (id: string, extra: Partial<PresenceState> = {}): PresenceState => ({
  location: { kind: "page", id },
  cursor: null,
  selection: [],
  ...extra,
});

describe("presence view helpers", () => {
  it("keys locations so that a page and a theme never collide", () => {
    expect(locationKey({ kind: "project" })).toBe("project");
    expect(locationKey({ kind: "page", id: "x" })).toBe("page:x");
    expect(locationKey({ kind: "theme", id: "x" })).toBe("theme:x");
  });

  it("finds the people at a location, and those that select a node", () => {
    const peers = {
      a: entry("a", "Ana", onPage("p1", { selection: ["n1"] })),
      b: entry("b", "Beto", onPage("p2", { selection: ["n1", "n2"] })),
      c: entry("c", "Cami", { location: { kind: "theme", id: "t1" }, cursor: null, selection: [] }),
      d: entry("d", "Dani", null),
    };
    expect(peersAt(peers, { kind: "page", id: "p1" }).map((e) => e.peer.name)).toEqual(["Ana"]);
    expect(peersAt(peers, { kind: "theme", id: "t1" }).map((e) => e.peer.name)).toEqual(["Cami"]);
    expect(peersSelecting(peers, "n1").map((e) => e.peer.name)).toEqual(["Ana", "Beto"]);
    expect(peersSelecting(peers, "n9")).toEqual([]);
  });

  it("shows a cursor only while it is on this canvas and recently moved", () => {
    const cursor = { x: 0.5, y: 10 };
    const moved = entry("a", "Ana", onPage("p1", { cursor }), 10_000);
    expect(isCursorVisible(moved, 10_000 + CURSOR_IDLE_MS - 1)).toBe(true);
    expect(isCursorVisible(moved, 10_000 + CURSOR_IDLE_MS)).toBe(false);
    expect(isCursorVisible(entry("b", "B", onPage("p1"), 10_000), 10_000)).toBe(false);
    expect(isCursorVisible(entry("c", "C", onPage("p1", { cursor }), null), 10_000)).toBe(false);
  });

  it("maps a remote cursor to the visible area of this canvas", () => {
    expect(cursorToViewport({ x: 0.25, y: 900 }, { width: 800, scrollY: 300 })).toEqual({
      left: 200,
      top: 600,
    });
  });

  it("sorts people by name, without changing the input", () => {
    const input = [entry("b", "Beto", null), entry("a", "ana", null)];
    expect(sortPeers(input).map((e) => e.peer.name)).toEqual(["ana", "Beto"]);
    expect(input[0]?.peer.name).toBe("Beto");
  });
});

describe("createPeerNoticeBatcher", () => {
  it("groups notices that arrive within the delay into one flush", () => {
    vi.useFakeTimers();
    const onFlush = vi.fn<(notices: { kind: "joined" | "left"; name: string }[]) => void>();
    const batcher = createPeerNoticeBatcher({ delayMs: 1_000, onFlush });

    batcher.push({ kind: "joined", name: "Ana" });
    batcher.push({ kind: "joined", name: "Beto" });
    batcher.push({ kind: "left", name: "Cami" });
    expect(onFlush).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1_000);
    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onFlush.mock.calls[0]?.[0]).toEqual([
      { kind: "joined", name: "Ana" },
      { kind: "joined", name: "Beto" },
      { kind: "left", name: "Cami" },
    ]);
    vi.useRealTimers();
  });

  it("flushes on demand and drops the queue on dispose", () => {
    vi.useFakeTimers();
    const onFlush = vi.fn<(notices: { kind: "joined" | "left"; name: string }[]) => void>();
    const batcher = createPeerNoticeBatcher({ delayMs: 1_000, onFlush });

    batcher.push({ kind: "joined", name: "Ana" });
    batcher.flush();
    expect(onFlush).toHaveBeenCalledTimes(1);

    batcher.push({ kind: "left", name: "Beto" });
    batcher.dispose();
    vi.advanceTimersByTime(5_000);
    expect(onFlush).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
