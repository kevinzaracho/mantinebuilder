import type { AppContext, Env } from "../env";
import type { RoomEvent } from "../realtime/events";
import { logger } from "./logger";

export type { RoomEvent } from "../realtime/events";

/** Tries per notification. Every room event is idempotent, so a retry is always safe. */
export const NOTIFY_ATTEMPTS = 3;
const NOTIFY_RETRY_MS = 100;

/**
 * Tells a project's room that REST wrote data (a page or theme changed or deleted, or the
 * members of the project changed). The room reloads the doc or closes sockets as needed.
 *
 * Never throws. A notification that keeps failing is logged: connected editors then get the
 * change at their next reconnect, and the REST request has already succeeded.
 */
export async function notifyRoom(env: Env, projectId: string, event: RoomEvent): Promise<void> {
  const rooms = env.ROOMS;
  if (!rooms) return;
  for (let attempt = 1; attempt <= NOTIFY_ATTEMPTS; attempt += 1) {
    try {
      const stub = rooms.get(rooms.idFromName(projectId));
      const response = await stub.fetch("https://room/notify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId, event }),
      });
      if (response.ok) return;
      logger.error(
        `[room-notify] ${event.kind} for ${projectId} answered ${response.status} (attempt ${attempt})`,
      );
    } catch (error) {
      logger.error(
        `[room-notify] ${event.kind} for ${projectId} failed (attempt ${attempt}):`,
        error,
      );
    }
    if (attempt < NOTIFY_ATTEMPTS) {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, NOTIFY_RETRY_MS * attempt));
    }
  }
}

/**
 * Sends the notification after the response, with `waitUntil` when the runtime provides an
 * execution context (Workers), and as a plain background promise otherwise (tests).
 */
export function scheduleRoomNotify(c: AppContext, projectId: string, event: RoomEvent): void {
  const task = notifyRoom(c.env, projectId, event);
  try {
    c.executionCtx.waitUntil(task);
  } catch {
    // No execution context: the promise still runs, and notifyRoom never rejects.
  }
}
