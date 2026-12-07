/**
 * Token usage from the upstream event stream, read on the way through.
 *
 * The proxy streams Anthropic's server-sent events to the browser unchanged. This meter sees the
 * same bytes and keeps only what billing needs: `message_start` carries the input tokens and the
 * last `message_delta` carries the running output count. Every other event is skipped without
 * being parsed: a line is looked at only when it contains the `"usage"` key, and text inside JSON
 * strings can never contain that key with its quotes unescaped.
 */

export interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
}

const USAGE_KEY = '"usage"';
const EMPTY: UsageTotals = { inputTokens: 0, outputTokens: 0 };

/** Input-side counts of one usage object (cache reads and writes are billed as input too). */
function inputCount(usage: Record<string, unknown>): number | null {
  const fields = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"];
  let total = 0;
  let seen = false;
  for (const field of fields) {
    const value = usage[field];
    if (typeof value === "number" && Number.isFinite(value)) {
      total += value;
      seen = true;
    }
  }
  return seen ? total : null;
}

/** Reads the usage fields from one SSE `data:` line. Anything else is ignored. */
function readUsageLine(line: string, totals: UsageTotals): void {
  if (!line.startsWith("data:")) return;
  let event: unknown;
  try {
    event = JSON.parse(line.slice(5));
  } catch {
    return;
  }
  if (typeof event !== "object" || event === null) return;
  const record = event as { type?: unknown; message?: unknown; usage?: unknown };

  if (record.type === "message_start" && typeof record.message === "object" && record.message) {
    const usage = (record.message as { usage?: unknown }).usage;
    if (typeof usage === "object" && usage !== null) {
      const input = inputCount(usage as Record<string, unknown>);
      if (input !== null) totals.inputTokens = input;
      const output = (usage as { output_tokens?: unknown }).output_tokens;
      if (typeof output === "number") totals.outputTokens = output;
    }
    return;
  }

  // The final message_delta holds the cumulative counts, so each one replaces the last.
  if (record.type === "message_delta" && typeof record.usage === "object" && record.usage) {
    const usage = record.usage as Record<string, unknown>;
    const input = inputCount(usage);
    if (input !== null) totals.inputTokens = input;
    if (typeof usage.output_tokens === "number") totals.outputTokens = usage.output_tokens;
  }
}

/**
 * Incremental meter. Feed it the raw bytes in order; `finish` returns the totals seen. Chunk
 * boundaries can fall anywhere: an incomplete line waits for its newline.
 */
export class UsageMeter {
  readonly #decoder = new TextDecoder();
  #pending = "";
  readonly #totals: UsageTotals = { ...EMPTY };

  push(chunk: Uint8Array): void {
    const text = this.#pending + this.#decoder.decode(chunk, { stream: true });
    const lastNewline = text.lastIndexOf("\n");
    if (lastNewline === -1) {
      this.#pending = text;
      return;
    }
    this.#pending = text.slice(lastNewline + 1);
    this.#scan(text, lastNewline);
  }

  /** Reads the last incomplete line, if any, and returns the totals. Safe to call once. */
  finish(): UsageTotals {
    const rest = this.#pending + this.#decoder.decode();
    this.#pending = "";
    if (rest.length > 0) this.#scan(rest, rest.length);
    return { ...this.#totals };
  }

  /** Scans complete lines of `text` that end at or before `end`, looking at `"usage"` hits only. */
  #scan(text: string, end: number): void {
    let hit = text.indexOf(USAGE_KEY);
    while (hit !== -1 && hit < end) {
      const lineStart = text.lastIndexOf("\n", hit) + 1;
      let lineEnd = text.indexOf("\n", hit);
      if (lineEnd === -1 || lineEnd > end) lineEnd = end;
      readUsageLine(text.slice(lineStart, lineEnd), this.#totals);
      hit = text.indexOf(USAGE_KEY, lineEnd);
    }
  }
}

/**
 * Passes a byte stream through unchanged and reports the usage once, when the stream ends, fails
 * or is cancelled. Cancelling the returned stream cancels the source, so a client that goes away
 * still stops the upstream request. It is a pull stream, so it reads no faster than the client.
 */
export function meterStream(
  source: ReadableStream<Uint8Array>,
  onDone: (totals: UsageTotals) => void,
): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  const meter = new UsageMeter();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onDone(meter.finish());
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (finished) return;
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await reader.read();
      } catch (error) {
        finish();
        controller.error(error);
        return;
      }
      // A cancel can land while a read is pending; the read then reports done and nothing is sent.
      if (finished) return;
      if (result.done) {
        finish();
        controller.close();
        return;
      }
      meter.push(result.value);
      controller.enqueue(result.value);
    },
    async cancel(reason) {
      finish();
      await reader.cancel(reason);
    },
  });
}
