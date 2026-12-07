import { MINUTE_MS } from "@shared/constants/durations";

/** Page and theme edits create a history snapshot at most once per this interval. */
export const HISTORY_SNAPSHOT_INTERVAL_MS = 5 * MINUTE_MS;

/** Only the newest entries are kept per page or theme. */
export const HISTORY_MAX_ENTRIES = 200;

export type HistoryChangeType = "create" | "update" | "restore" | "import";

/**
 * Throttling rule for history snapshots. Creates, restores and imports always snapshot.
 * Other changes snapshot only when the latest snapshot is at least 5 minutes old.
 */
export function shouldCreateSnapshot(input: {
  changeType: HistoryChangeType;
  latestCreatedAt: number | null;
  now: number;
}): boolean {
  if (input.changeType !== "update" || input.latestCreatedAt === null) {
    return true;
  }
  return input.now - input.latestCreatedAt >= HISTORY_SNAPSHOT_INTERVAL_MS;
}
