/** Limits of the realtime room. Shared by the Durable Object, the route and the tests. */

/** Largest text frame accepted from a client, in UTF-8 bytes. */
export const MAX_FRAME_BYTES = 512 * 1024;

/**
 * Accepted ops remembered per doc for duplicate detection. The write-ahead log keeps at least
 * this many ops (see room-store.ts), so the window survives hibernation and flushes.
 */
export const DEDUPE_WINDOW = 10_000;

/** Delay between the first unflushed op and the write to D1. */
export const FLUSH_DELAY_MS = 2_000;

/** Delay before retrying a flush that failed. */
export const FLUSH_RETRY_MS = 5_000;

/** Minimum time between presence broadcasts from one socket (server-side throttle). */
export const PRESENCE_MIN_INTERVAL_MS = 30;

/**
 * Upper bound for the presence kept in a socket attachment. Platform attachments are capped at
 * 16 KiB; the selection is trimmed to fit.
 */
export const PRESENCE_MAX_BYTES = 4_096;

/** Docs one socket may subscribe to. */
export const MAX_SUBSCRIPTIONS = 50;

/** Close code sent when a member loses access to the room. Private range (3000-4999). */
export const CLOSE_ACCESS_REVOKED = 4003;

/** Close code sent when a socket has no session attachment (should not happen). */
export const CLOSE_NO_SESSION = 4001;
