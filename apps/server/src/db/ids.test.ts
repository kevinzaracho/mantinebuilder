import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { createId } from "./ids";

describe("createId", () => {
  it("produces a CUID-compatible id: 'c' + 24 base36 characters", () => {
    const id = createId();

    expect(id).toMatch(/^c[0-9a-z]{24}$/);
    expect(z.cuid().safeParse(id).success).toBe(true);
  });

  it("does not repeat across a sample", () => {
    const ids = new Set(Array.from({ length: 2_000 }, () => createId()));

    expect(ids.size).toBe(2_000);
  });
});
