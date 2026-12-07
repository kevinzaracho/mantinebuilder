import type { AnyOp, OpEnvelope } from "./types";

export interface RoomDocStateOptions<D, O> {
  apply: (doc: D, op: O) => D;
  state: D;
  version?: number;
  /** How many recent `clientId`/op-id pairs are remembered for dedupe. Default 1000. */
  dedupeWindow?: number;
}

export interface BatchResult<O> {
  /** Version before the batch. */
  fromVersion: number;
  /** Ops applied, in order. The new version is fromVersion + accepted.length. */
  accepted: OpEnvelope<O>[];
  /** Op ids already applied from this client (resends). They are not applied again. */
  duplicates: string[];
}

/**
 * Server-side document state for one doc, free of I/O (used by the Durable Object).
 * Applies ops in arrival order. Every accepted op bumps the version by one.
 */
export class RoomDocState<D, O extends AnyOp = AnyOp> {
  readonly #apply: (doc: D, op: O) => D;
  readonly #window: number;
  readonly #seen = new Set<string>();
  #state: D;
  #version: number;
  #dirty = false;

  constructor(opts: RoomDocStateOptions<D, O>) {
    const window = opts.dedupeWindow ?? 1000;
    if (!Number.isInteger(window) || window < 1) {
      throw new RangeError("dedupeWindow must be an integer >= 1");
    }
    this.#apply = opts.apply;
    this.#state = opts.state;
    this.#version = opts.version ?? 0;
    this.#window = window;
  }

  get state(): D {
    return this.#state;
  }

  get version(): number {
    return this.#version;
  }

  /** True when an op was accepted since the last markClean(). */
  get dirty(): boolean {
    return this.#dirty;
  }

  applyBatch(clientId: string, ops: OpEnvelope<O>[]): BatchResult<O> {
    const fromVersion = this.#version;
    const accepted: OpEnvelope<O>[] = [];
    const duplicates: string[] = [];
    for (const envelope of ops) {
      const key = JSON.stringify([clientId, envelope.id]);
      if (this.#seen.has(key)) {
        duplicates.push(envelope.id);
        continue;
      }
      this.#state = this.#apply(this.#state, envelope.op);
      this.#version += 1;
      accepted.push(envelope);
      this.#remember(key);
    }
    if (accepted.length > 0) this.#dirty = true;
    return { fromVersion, accepted, duplicates };
  }

  markClean(): void {
    this.#dirty = false;
  }

  #remember(key: string): void {
    this.#seen.add(key);
    while (this.#seen.size > this.#window) {
      const oldest = this.#seen.values().next();
      if (oldest.done) break;
      this.#seen.delete(oldest.value);
    }
  }
}
