import { describe, expect, it, vi } from "vite-plus/test";
import { meterStream, type UsageTotals, UsageMeter } from "./usage-meter";

const SSE = [
  "event: message_start",
  'data: {"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","content":[],"usage":{"input_tokens":25,"cache_creation_input_tokens":100,"cache_read_input_tokens":40,"output_tokens":1}}}',
  "",
  "event: content_block_start",
  'data: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}',
  "",
  "event: content_block_delta",
  'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"the \\"usage\\" key is quoted"}}',
  "",
  "event: content_block_delta",
  'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"more text"}}',
  "",
  "event: message_delta",
  'data: {"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":7}}',
  "",
  "event: message_stop",
  'data: {"type":"message_stop"}',
  "",
  "",
].join("\n");

function bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** A source stream that yields the given chunks, then closes. */
function sourceOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks[index];
      index += 1;
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
  });
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

describe("UsageMeter", () => {
  it("takes the input tokens from message_start and the final output count from message_delta", () => {
    const meter = new UsageMeter();
    meter.push(bytes(SSE));

    expect(meter.finish()).toEqual({ inputTokens: 165, outputTokens: 7 });
  });

  it("reaches the same totals for any chunk boundaries, down to one byte at a time", () => {
    const whole = new UsageMeter();
    whole.push(bytes(SSE));

    const bytewise = new UsageMeter();
    for (const byte of bytes(SSE)) bytewise.push(new Uint8Array([byte]));

    expect(bytewise.finish()).toEqual(whole.finish());
  });

  it("does not read the usage key inside streamed text", () => {
    const meter = new UsageMeter();
    meter.push(
      bytes(
        'data: {"type":"content_block_delta","delta":{"text":"\\"usage\\":{\\"input_tokens\\":999}"}}\n',
      ),
    );

    expect(meter.finish()).toEqual({ inputTokens: 0, outputTokens: 0 });
  });

  it("keeps the last message_delta when several arrive", () => {
    const meter = new UsageMeter();
    meter.push(
      bytes(
        'data: {"type":"message_delta","usage":{"output_tokens":3}}\n\n' +
          'data: {"type":"message_delta","usage":{"output_tokens":9}}\n\n',
      ),
    );

    expect(meter.finish()).toEqual({ inputTokens: 0, outputTokens: 9 });
  });

  it("reads a last line that has no newline when the stream ends", () => {
    const meter = new UsageMeter();
    meter.push(bytes('data: {"type":"message_delta","usage":{"output_tokens":4}}'));

    expect(meter.finish()).toEqual({ inputTokens: 0, outputTokens: 4 });
  });

  it("returns zeros for a stream that reports no usage or is not JSON", () => {
    const meter = new UsageMeter();
    meter.push(bytes('event: ping\ndata: {not json "usage"\n\n'));

    expect(meter.finish()).toEqual({ inputTokens: 0, outputTokens: 0 });
  });
});

describe("meterStream", () => {
  it("passes the bytes through unchanged and reports the totals once, at the end", async () => {
    const onDone = vi.fn<(totals: UsageTotals) => void>();
    const text = SSE;
    const chunks = [bytes(text.slice(0, 40)), bytes(text.slice(40, 300)), bytes(text.slice(300))];

    const out = await readAll(meterStream(sourceOf(chunks), onDone));

    expect(new TextDecoder().decode(out)).toBe(text);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ inputTokens: 165, outputTokens: 7 });
  });

  it("cancels the source and reports what it saw when the client goes away", async () => {
    const onDone = vi.fn<(totals: UsageTotals) => void>();
    const cancelled = vi.fn<(reason: unknown) => void>();
    const source = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          bytes('data: {"type":"message_start","message":{"usage":{"input_tokens":12}}}\n'),
        );
      },
      pull() {
        // The upstream would keep going; the test only needs the first chunk.
      },
      cancel(reason) {
        cancelled(reason);
      },
    });

    const body = meterStream(source, onDone);
    const reader = body.getReader();
    await reader.read();
    await reader.cancel("client left");

    expect(cancelled).toHaveBeenCalledWith("client left");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ inputTokens: 12, outputTokens: 0 });
  });

  it("reports once and errors the client stream when the source fails", async () => {
    const onDone = vi.fn<(totals: UsageTotals) => void>();
    const source = new ReadableStream<Uint8Array>({
      pull() {
        throw new Error("upstream reset");
      },
    });

    const reader = meterStream(source, onDone).getReader();

    await expect(reader.read()).rejects.toThrow("upstream reset");
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
