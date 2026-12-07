import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { randomUuid } from "./random-uuid";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("randomUuid", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a v4 UUID when crypto.randomUUID exists", () => {
    expect(randomUuid()).toMatch(UUID_V4);
  });

  it("falls back to getRandomValues when randomUUID is missing (plain HTTP)", () => {
    const getRandomValues = vi.fn((array: Uint8Array) => {
      array.fill(0xff);
      return array;
    });
    vi.stubGlobal("crypto", { getRandomValues });

    const id = randomUuid();

    expect(getRandomValues).toHaveBeenCalledTimes(1);
    expect(id).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(id).toMatch(UUID_V4);
  });
});
