import { describe, expect, it } from "vite-plus/test";
import { MAX_OPS_PER_MESSAGE } from "@mantinebuilder/collab";
import { parseFrame, utf8ByteLength } from "./frames";
import { MAX_FRAME_BYTES } from "./limits";

describe("utf8ByteLength", () => {
  it("counts bytes the way TextEncoder does, including surrogate pairs", () => {
    const samples = [
      "",
      "plain ascii",
      "ñandú — café",
      "emoji 🙂 and 𝄞",
      "中文字符",
      "\uD800 lone",
    ];
    for (const sample of samples) {
      expect(utf8ByteLength(sample)).toBe(new TextEncoder().encode(sample).length);
    }
  });
});

describe("parseFrame", () => {
  it("accepts a well-formed client message", () => {
    const result = parseFrame(JSON.stringify({ type: "subscribe", doc: "page:abc" }));
    expect(result).toEqual({ ok: true, message: { type: "subscribe", doc: "page:abc" } });
  });

  it("rejects binary frames", () => {
    const result = parseFrame(new ArrayBuffer(4));
    expect(result).toMatchObject({ ok: false, code: "BAD_FRAME" });
  });

  it("rejects frames over 512 KB, counted in bytes rather than characters", () => {
    expect(parseFrame("x".repeat(MAX_FRAME_BYTES + 1))).toMatchObject({
      ok: false,
      code: "FRAME_TOO_LARGE",
    });
    // 300 000 characters of 3 bytes each: under the character count, over the byte limit.
    expect(parseFrame("€".repeat(300_000))).toMatchObject({ ok: false, code: "FRAME_TOO_LARGE" });
  });

  it("answers invalid JSON with BAD_JSON and unknown shapes with BAD_MESSAGE", () => {
    expect(parseFrame("{nope")).toMatchObject({ ok: false, code: "BAD_JSON" });
    expect(parseFrame(JSON.stringify({ type: "teleport" }))).toMatchObject({
      ok: false,
      code: "BAD_MESSAGE",
    });
    expect(parseFrame(JSON.stringify({ type: "subscribe", doc: "room:1" }))).toMatchObject({
      ok: false,
      code: "BAD_MESSAGE",
    });
  });

  it("rejects batches over the per-message op limit before validating their contents", () => {
    const ops = Array.from({ length: MAX_OPS_PER_MESSAGE + 1 }, () => ({ nonsense: true }));
    expect(parseFrame(JSON.stringify({ type: "ops", doc: "page:x", ops }))).toMatchObject({
      ok: false,
      code: "BATCH_TOO_LARGE",
    });
  });
});
