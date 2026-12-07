import { z } from "zod";
import { DocKeySchema, type DocKey } from "@mantinebuilder/collab";

/**
 * Events the REST handlers send to a project's room after they change data in D1 (see
 * lib/room-notify.ts). The room reloads the affected doc or closes sockets as needed.
 */
export type RoomEvent =
  | { kind: "doc-changed"; doc: DocKey }
  | { kind: "doc-deleted"; doc: DocKey }
  | { kind: "members-changed" };

/** Body of `POST https://room/notify`. */
export interface RoomNotice {
  projectId: string;
  event: RoomEvent;
}

export const RoomNoticeSchema = z.object({
  projectId: z.string().min(1).max(200),
  event: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("doc-changed"), doc: DocKeySchema }),
    z.object({ kind: z.literal("doc-deleted"), doc: DocKeySchema }),
    z.object({ kind: z.literal("members-changed") }),
  ]),
});

/** Parses a notice body. Returns null for anything else (the caller answers 400). */
export function parseRoomNotice(value: unknown): RoomNotice | null {
  const parsed = RoomNoticeSchema.safeParse(value);
  return parsed.success ? (parsed.data as RoomNotice) : null;
}
