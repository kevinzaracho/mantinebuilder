/**
 * Room connection settings. The room is the WebSocket of a project on the API:
 * `<api>/projects/:projectId/room`, where `<api>` is the same `apiBaseUrl` the REST calls use.
 */

import { apiBaseUrl } from "@mantinebuilder/shared/utils";

/** Heartbeat interval. The Worker answers `{"type":"ping"}` without waking the room. */
export const ROOM_HEARTBEAT_MS = 25_000;

/** After this long without a connection, REST saves are offered as a fallback. */
export const OFFLINE_FALLBACK_MS = 10_000;

/** Presence is sent at most this often (trailing edge keeps the last state). */
export const PRESENCE_THROTTLE_MS = 50;

/** A cursor that has not moved for this long is hidden. */
export const CURSOR_IDLE_MS = 5_000;

/** Ops per message. Matches the protocol limit (MAX_OPS_PER_MESSAGE). */
export const OPS_PER_MESSAGE = 200;

export interface RoomEndpoint {
  host: string;
  protocol: "ws" | "wss";
  /** Path without a leading slash, for partysocket's basePath */
  basePath: string;
}

/** Pure: derives the room endpoint from the API base and the page URL (for relative bases). */
export function roomEndpoint(apiBase: string, pageUrl: string, projectId: string): RoomEndpoint {
  const url = new URL(apiBase, pageUrl);
  const prefix = url.pathname.replace(/^\/+|\/+$/g, "");
  return {
    host: url.host,
    protocol: url.protocol === "https:" ? "wss" : "ws",
    basePath: `${prefix}/projects/${encodeURIComponent(projectId)}/room`,
  };
}

/** The endpoint of a project in this build (VITE_API_URL, or the same origin in development). */
export function roomEndpointForProject(projectId: string): RoomEndpoint {
  return roomEndpoint(apiBaseUrl(import.meta.env.VITE_API_URL), window.location.href, projectId);
}
