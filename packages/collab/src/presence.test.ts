import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { colorForUser, initials, throttle, USER_COLORS } from "./presence";

const luminance = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (c: number): number => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
};

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe("colorForUser", () => {
  it("is deterministic and always returns a palette colour", () => {
    for (const id of ["u1", "user-2", "ünï", "a".repeat(200)]) {
      const color = colorForUser(id);
      expect(color).toBe(colorForUser(id));
      expect(USER_COLORS).toContain(color);
    }
  });

  it("spreads many users over the palette", () => {
    const used = new Set<string>();
    for (let i = 0; i < 500; i += 1) used.add(colorForUser(`user-${i}`));
    expect(used.size).toBe(USER_COLORS.length);
  });

  it("palette has 12 colours, each with at least 3:1 contrast on white and on a dark canvas", () => {
    expect(USER_COLORS).toHaveLength(12);
    for (const color of USER_COLORS) {
      expect(contrast(color, "#ffffff")).toBeGreaterThanOrEqual(3);
      expect(contrast(color, "#1e1e1e")).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("initials", () => {
  it("takes the first letter of the first and last word", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("  grace   brewster hopper ")).toBe("GH");
    expect(initials("kevin")).toBe("K");
  });

  it("returns ? for an empty name and keeps code points whole", () => {
    expect(initials("   ")).toBe("?");
    expect(initials("Éva Ñandú")).toBe("ÉÑ");
    expect(initials("😀 smile")).toBe("😀S");
  });
});

describe("throttle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs the first call at once, then at most once per window with the latest arguments", () => {
    const spy = vi.fn<(value: number) => void>();
    const throttled = throttle(spy, 100);
    throttled(1);
    throttled(2);
    throttled(3);
    expect(spy.mock.calls).toEqual([[1]]);
    vi.advanceTimersByTime(100);
    expect(spy.mock.calls).toEqual([[1], [3]]);
    vi.advanceTimersByTime(1000);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("calls again immediately once the window has passed", () => {
    const spy = vi.fn<(value: number) => void>();
    const throttled = throttle(spy, 50);
    throttled(1);
    vi.advanceTimersByTime(60);
    throttled(2);
    expect(spy.mock.calls).toEqual([[1], [2]]);
  });

  it("cancel drops a pending call and flush runs it now", () => {
    const spy = vi.fn<(value: number) => void>();
    const throttled = throttle(spy, 100);
    throttled(1); // runs now
    throttled(2); // pending trailing call
    throttled.cancel(); // drops it
    vi.advanceTimersByTime(500);
    expect(spy.mock.calls).toEqual([[1]]);
    throttled(3); // window has passed, so this runs at once
    throttled(4); // pending trailing call
    throttled.flush(); // runs it now
    expect(spy.mock.calls).toEqual([[1], [3], [4]]);
    vi.advanceTimersByTime(1000);
    expect(spy).toHaveBeenCalledTimes(3);
  });
});
