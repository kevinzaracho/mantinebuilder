/**
 * Pure helpers behind the presence UI: where people are, which cursors are visible, where a
 * remote cursor lands on this canvas, and the batching of join and leave notices.
 */

import type { PresenceState } from "@mantinebuilder/collab";
import type { PeerEntry } from "./collab-store";
import { CURSOR_IDLE_MS } from "./room-config";

export type PresenceLocation = PresenceState["location"];

/** Stable key of a location, for comparisons and maps ("project", "page:<id>", "theme:<id>"). */
export function locationKey(location: PresenceLocation): string {
  return location.kind === "project" ? "project" : `${location.kind}:${location.id}`;
}

/** Peers whose presence says they are at this location. */
export function peersAt(peers: Record<string, PeerEntry>, location: PresenceLocation): PeerEntry[] {
  const key = locationKey(location);
  return Object.values(peers).filter(
    (entry) => entry.state !== null && locationKey(entry.state.location) === key,
  );
}

/** Peers that select this node (the node is in their selection). */
export function peersSelecting(peers: Record<string, PeerEntry>, nodeId: string): PeerEntry[] {
  return Object.values(peers).filter((entry) => entry.state?.selection.includes(nodeId) ?? false);
}

/** A cursor is shown while the person is on this canvas and moved recently. */
export function isCursorVisible(entry: PeerEntry, now: number): boolean {
  if (!entry.state?.cursor || entry.updatedAt === null) return false;
  return now - entry.updatedAt < CURSOR_IDLE_MS;
}

/**
 * A remote cursor (x: 0..1 of the canvas width, y: px from the page top) as a position inside
 * the iframe's visible area, for the overlay. `scrollY` is this editor's canvas scroll.
 */
export function cursorToViewport(
  cursor: { x: number; y: number },
  canvas: { width: number; scrollY: number },
): { left: number; top: number } {
  return { left: cursor.x * canvas.width, top: cursor.y - canvas.scrollY };
}

/**
 * The activity other people see for this editor. "generating" wins over "editing": while Claude
 * works for this person, the edits are Claude's, and peers show the "+ Claude" badge.
 */
export function presenceActivity(input: {
  editing: boolean;
  generating: boolean;
}): NonNullable<PresenceState["activity"]> {
  if (input.generating) return "generating";
  return input.editing ? "editing" : "idle";
}

/** True when this person's presence says Claude is editing for them. */
export function isGenerating(entry: PeerEntry): boolean {
  return entry.state?.activity === "generating";
}

/**
 * Where the "Claude is editing" tag of a person goes: beside their pointer while it is visible,
 * otherwise on the first node they selected that is on this canvas. Null when neither is known,
 * and the avatar badge stays the only sign.
 */
export function claudeTagAnchor(
  entry: PeerEntry,
  input: {
    rects: Readonly<Record<string, { top: number; left: number }>>;
    canvas: { width: number; scrollY: number };
    now: number;
  },
): { left: number; top: number } | null {
  const cursor = entry.state?.cursor;
  if (cursor && isCursorVisible(entry, input.now)) {
    return cursorToViewport(cursor, input.canvas);
  }
  for (const nodeId of entry.state?.selection ?? []) {
    const rect = input.rects[nodeId];
    if (rect) return { left: rect.left, top: rect.top };
  }
  return null;
}

/** Sorted by name, so the avatar stack does not reorder while people move around. */
export function sortPeers(entries: PeerEntry[]): PeerEntry[] {
  return [...entries].sort((a, b) => a.peer.name.localeCompare(b.peer.name));
}

export interface PeerNotice {
  kind: "joined" | "left";
  name: string;
}

/**
 * Groups join and leave notices that arrive close together (a class of people joining at once
 * becomes one notice). The batch is flushed `delayMs` after the first notice.
 */
export function createPeerNoticeBatcher(options: {
  delayMs: number;
  onFlush: (notices: PeerNotice[]) => void;
  setTimeout?: (callback: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}) {
  const schedule =
    options.setTimeout ??
    ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms));
  const cancel =
    options.clearTimeout ?? ((handle: unknown) => globalThis.clearTimeout(handle as never));
  let queue: PeerNotice[] = [];
  let timer: unknown = null;

  const flush = (): void => {
    if (timer !== null) cancel(timer);
    timer = null;
    const batch = queue;
    queue = [];
    if (batch.length > 0) options.onFlush(batch);
  };

  return {
    push(notice: PeerNotice): void {
      queue.push(notice);
      if (timer === null) timer = schedule(flush, options.delayMs);
    },
    flush,
    /** Drops the queued notices (unmount) */
    dispose(): void {
      if (timer !== null) cancel(timer);
      timer = null;
      queue = [];
    },
  };
}
