import type { DocKey, Peer, PresenceState } from "@mantinebuilder/collab";
import { PRESENCE_MAX_BYTES } from "./limits";

/**
 * Per-socket state kept in the WebSocket attachment. It survives hibernation, so the room can
 * rebuild its routing (who is subscribed to what, who is who) after the object is evicted.
 */
export interface SocketAttachment {
  /** Random id of this connection. Used in broadcast ops, presence and peer messages. */
  clientId: string;
  peer: Peer;
  subscriptions: DocKey[];
  presence: PresenceState | null;
  /** Epoch ms of the last presence accepted from this socket (server-side throttle). */
  lastPresenceAt: number;
}

function isPeerLike(value: unknown): value is Peer {
  if (typeof value !== "object" || value === null) return false;
  const peer = value as Record<string, unknown>;
  return (
    typeof peer.clientId === "string" &&
    typeof peer.userId === "string" &&
    typeof peer.role === "string"
  );
}

function isAttachment(value: unknown): value is SocketAttachment {
  if (typeof value !== "object" || value === null) return false;
  const attachment = value as Record<string, unknown>;
  return (
    typeof attachment.clientId === "string" &&
    isPeerLike(attachment.peer) &&
    Array.isArray(attachment.subscriptions) &&
    typeof attachment.lastPresenceAt === "number"
  );
}

/** The session attachment of a socket, or null when it has none (a stranger socket). */
export function readAttachment(ws: WebSocket): SocketAttachment | null {
  let value: unknown;
  try {
    value = ws.deserializeAttachment();
  } catch {
    return null;
  }
  return isAttachment(value) ? value : null;
}

function jsonBytes(value: unknown): number {
  return JSON.stringify(value).length;
}

/**
 * Presence that fits the attachment budget. The selection is halved until the JSON fits. A
 * truncated selection only affects the initial `welcome` of late joiners.
 */
export function fitPresence(state: PresenceState): PresenceState {
  let fitted = state;
  while (jsonBytes(fitted) > PRESENCE_MAX_BYTES && fitted.selection.length > 0) {
    fitted = {
      ...fitted,
      selection: fitted.selection.slice(0, Math.floor(fitted.selection.length / 2)),
    };
  }
  return fitted;
}
