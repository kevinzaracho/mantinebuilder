import { describe, expect, it } from "vite-plus/test";
import { HISTORY_SNAPSHOT_INTERVAL_MS, shouldCreateSnapshot } from "./history";

const NOW = 1_700_000_000_000;

describe("shouldCreateSnapshot", () => {
  it("always snapshots creates, restores and imports", () => {
    for (const changeType of ["create", "restore", "import"] as const) {
      expect(shouldCreateSnapshot({ changeType, latestCreatedAt: NOW - 1_000, now: NOW })).toBe(
        true,
      );
    }
  });

  it("snapshots an update when there is no earlier snapshot", () => {
    expect(shouldCreateSnapshot({ changeType: "update", latestCreatedAt: null, now: NOW })).toBe(
      true,
    );
  });

  it("throttles updates made less than 5 minutes after the latest snapshot", () => {
    expect(
      shouldCreateSnapshot({
        changeType: "update",
        latestCreatedAt: NOW - (HISTORY_SNAPSHOT_INTERVAL_MS - 1),
        now: NOW,
      }),
    ).toBe(false);
  });

  it("snapshots an update once the latest snapshot is 5 minutes old or more", () => {
    expect(
      shouldCreateSnapshot({
        changeType: "update",
        latestCreatedAt: NOW - HISTORY_SNAPSHOT_INTERVAL_MS,
        now: NOW,
      }),
    ).toBe(true);
  });
});
