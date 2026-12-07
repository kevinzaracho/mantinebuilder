import {
  parseClientMessage,
  MAX_OPS_PER_MESSAGE,
  type ClientMessage,
} from "@mantinebuilder/collab";
import { MAX_FRAME_BYTES } from "./limits";

export type FrameErrorCode =
  | "FRAME_TOO_LARGE"
  | "BAD_FRAME"
  | "BAD_JSON"
  | "BAD_MESSAGE"
  | "BATCH_TOO_LARGE";

export type FrameResult =
  | { ok: true; message: ClientMessage }
  | { ok: false; code: FrameErrorCode; message: string };

/** Exact UTF-8 length of a string. */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
      // A surrogate pair is one 4-byte character: count it once.
      const next = text.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index += 1;
      } else bytes += 3;
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Validates one incoming frame. Text frames only, at most MAX_FRAME_BYTES, JSON, a known
 * message shape, and at most MAX_OPS_PER_MESSAGE ops. Never throws.
 */
export function parseFrame(frame: string | ArrayBuffer): FrameResult {
  if (typeof frame !== "string") {
    return { ok: false, code: "BAD_FRAME", message: "Binary frames are not supported" };
  }
  if (frame.length > MAX_FRAME_BYTES || utf8ByteLength(frame) > MAX_FRAME_BYTES) {
    return { ok: false, code: "FRAME_TOO_LARGE", message: "Frame is larger than 512 KB" };
  }

  let json: unknown;
  try {
    json = JSON.parse(frame);
  } catch {
    return { ok: false, code: "BAD_JSON", message: "Frame is not valid JSON" };
  }

  if (
    typeof json === "object" &&
    json !== null &&
    (json as { type?: unknown }).type === "ops" &&
    Array.isArray((json as { ops?: unknown }).ops) &&
    (json as { ops: unknown[] }).ops.length > MAX_OPS_PER_MESSAGE
  ) {
    return {
      ok: false,
      code: "BATCH_TOO_LARGE",
      message: `A message carries at most ${MAX_OPS_PER_MESSAGE} ops`,
    };
  }

  const parsed = parseClientMessage(json);
  if (!parsed.ok) {
    return { ok: false, code: "BAD_MESSAGE", message: parsed.error };
  }
  return { ok: true, message: parsed.value };
}
