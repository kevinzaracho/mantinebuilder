import { describe, expect, it } from "vite-plus/test";
import type { PresenceState } from "@mantinebuilder/collab";
import { fitPresence } from "./attachment";
import { PRESENCE_MAX_BYTES } from "./limits";

function presence(selection: string[]): PresenceState {
  return {
    location: { kind: "page", id: "p1" },
    cursor: { x: 0.5, y: 10 },
    selection,
    activity: "editing",
  };
}

describe("fitPresence", () => {
  it("keeps presence that fits the attachment budget as it is", () => {
    const small = presence(["n1", "n2"]);
    expect(fitPresence(small)).toEqual(small);
  });

  it("trims an oversized selection until the presence fits the budget", () => {
    const longId = (index: number) => `node-${index}-${"x".repeat(150)}`;
    const huge = presence(Array.from({ length: 1000 }, (_, index) => longId(index)));
    const fitted = fitPresence(huge);
    expect(JSON.stringify(fitted).length).toBeLessThanOrEqual(PRESENCE_MAX_BYTES);
    expect(fitted.selection.length).toBeGreaterThan(0);
    expect(fitted.selection).toEqual(huge.selection.slice(0, fitted.selection.length));
    expect(fitted.location).toEqual(huge.location);
  });
});
