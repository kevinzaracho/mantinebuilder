/**
 * Every REST save of a page or theme asks this first. While the room carries the document and is
 * reachable, the save is not sent through REST: the room already has the changes, and a second
 * writer would race with it. REST is used for the explicit save after the room has been
 * unreachable for OFFLINE_FALLBACK_MS (or for local projects, which have no room).
 */

import { useCollabStore } from "./collab-store";

export type SyncMode = "rest" | "room";

export function roomSavesAutomatically(syncMode: SyncMode): boolean {
  return syncMode === "room" && !useCollabStore.getState().offlineLong;
}
