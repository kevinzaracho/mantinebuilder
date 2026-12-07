import { z } from "zod";

/*
 * Identity handed from the Worker route to the Durable Object. The route builds these headers
 * from the verified session and membership, and nothing else reaches the object, so the object
 * can trust them. The room is not reachable from outside the Worker.
 */

export const PEER_HEADER = "x-mantinebuilder-peer";
export const PROJECT_HEADER = "x-mantinebuilder-project";

export type RoomRole = "owner" | "editor" | "viewer";

export interface RoomPeerHeader {
  userId: string;
  name: string;
  avatarUrl: string | null;
  role: RoomRole;
}

const RoomPeerHeaderSchema = z.object({
  userId: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  avatarUrl: z.string().max(2000).nullable(),
  role: z.enum(["owner", "editor", "viewer"]),
});

export function encodePeerHeader(peer: RoomPeerHeader): string {
  return JSON.stringify(peer);
}

/** Parses the trusted header. Returns null for a missing or malformed value. */
export function decodePeerHeader(value: string | null): RoomPeerHeader | null {
  if (!value) return null;
  let json: unknown;
  try {
    json = JSON.parse(value);
  } catch {
    return null;
  }
  const parsed = RoomPeerHeaderSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/** A project role as a room role, or null for anything else (for example no membership). */
export function toRoomRole(role: string | null | undefined): RoomRole | null {
  return role === "owner" || role === "editor" || role === "viewer" ? role : null;
}
