import type { DocKey, OpEnvelope, PageDoc, ThemeDoc } from "./types";

/*
 * WebSocket protocol. JSON text frames. One socket per client; a client subscribes to docs.
 *
 * Snapshot and reconnect rule: after a sync request or a reconnect the room answers with a
 * snapshot at the current version. Ops broadcast before the snapshot on the same socket are
 * applied before it, so a client's pending ops are never already in its snapshot, EXCEPT when a
 * broadcast was lost with a dropped socket. Then a resent op is a duplicate, and the room answers
 * the resend with reject { reason: "duplicate" }. Dropping such an op is correct, because it is
 * already in the snapshot.
 */

export interface Peer {
  clientId: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  color: string;
  role: "owner" | "editor" | "viewer";
  isAgent?: boolean | undefined;
}

export interface PresenceState {
  location: { kind: "project" } | { kind: "page"; id: string } | { kind: "theme"; id: string };
  cursor: { x: number; y: number } | null; // x: 0..1 of canvas width, y: px from page top
  selection: string[]; // node ids
  activity?: "idle" | "editing" | "typing" | "generating" | undefined;
}

export type ClientMessage =
  | { type: "subscribe"; doc: DocKey }
  | { type: "unsubscribe"; doc: DocKey }
  | { type: "ops"; doc: DocKey; ops: OpEnvelope[] }
  | { type: "sync"; doc: DocKey }
  | { type: "presence"; state: PresenceState };

export type ServerMessage =
  | { type: "welcome"; self: Peer; peers: (Peer & { state: PresenceState | null })[] }
  | { type: "snapshot"; doc: DocKey; version: number; state: PageDoc | ThemeDoc }
  | { type: "ops"; doc: DocKey; fromVersion: number; ops: OpEnvelope[]; clientId: string }
  | { type: "reject"; doc: DocKey; ids: string[]; reason: string }
  | { type: "peer.join"; peer: Peer }
  | { type: "peer.leave"; clientId: string }
  | { type: "presence"; clientId: string; state: PresenceState }
  | { type: "error"; code: string; message: string };
