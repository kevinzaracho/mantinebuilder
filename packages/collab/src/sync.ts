import type { AnyOp, OpEnvelope } from "./types";

export interface DocSyncOptions<D, O> {
  /** Must be the same deterministic function the room uses. */
  apply: (doc: D, op: O) => D;
  /** Unique per client op id. Defaults to crypto.randomUUID(). */
  createId?: () => string;
}

export interface ReceiveResult<O> {
  applied: boolean;
  needsResync: boolean;
  /** Ops authored by other clients (empty for our own echoed batch). */
  remoteOps: O[];
}

/**
 * Client-side sync state for one document (Replicache-style).
 *
 * - `confirmed` is the server state at `version`, built only from ops the room broadcast.
 * - `pending` are local ops not yet acknowledged, in order.
 * - `displayed` is `confirmed` with `pending` applied on top; it is what the user sees.
 *
 * Before the first snapshot the doc is not ready: `confirmed`, `displayed` and `local()` throw,
 * and `receiveOps()` asks for a resync.
 */
export class DocSync<D, O extends AnyOp> {
  readonly #apply: (doc: D, op: O) => D;
  readonly #createId: () => string;
  readonly #listeners = new Set<(displayed: D) => void>();
  /** Null until the first snapshot. */
  #view: { confirmed: D; displayed: D } | null = null;
  #version = 0;
  #pending: OpEnvelope<O>[] = [];

  constructor(opts: DocSyncOptions<D, O>) {
    this.#apply = opts.apply;
    this.#createId = opts.createId ?? (() => crypto.randomUUID());
  }

  get ready(): boolean {
    return this.#view !== null;
  }

  get confirmed(): D {
    return this.#requireView().confirmed;
  }

  get displayed(): D {
    return this.#requireView().displayed;
  }

  get version(): number {
    return this.#version;
  }

  get pending(): readonly OpEnvelope<O>[] {
    return this.#pending;
  }

  /** Replaces `confirmed` (keeps pending ops). Used on first load and on every resync. */
  loadSnapshot(state: D, version: number): void {
    this.#version = version;
    this.#view = { confirmed: state, displayed: this.#project(state) };
    this.#notify();
  }

  /** Queues local ops and returns their envelopes for the caller to send. */
  local(ops: O[]): OpEnvelope<O>[] {
    const view = this.#requireView();
    if (ops.length === 0) return [];
    const envelopes = ops.map((op) => ({ id: this.#createId(), op }));
    this.#pending = [...this.#pending, ...envelopes];
    this.#view = { confirmed: view.confirmed, displayed: this.#project(view.confirmed) };
    this.#notify();
    return envelopes;
  }

  /**
   * Applies a broadcast batch. If `fromVersion` does not match our version, nothing is applied
   * and the caller must sync. Otherwise the batch is applied to `confirmed`, and our own ops
   * are acknowledged (removed from pending).
   */
  receiveOps(
    msg: { fromVersion: number; ops: OpEnvelope<O>[]; clientId: string },
    selfClientId: string,
  ): ReceiveResult<O> {
    const view = this.#view;
    if (view === null || msg.fromVersion !== this.#version) {
      return { applied: false, needsResync: true, remoteOps: [] };
    }
    let confirmed = view.confirmed;
    for (const envelope of msg.ops) {
      confirmed = this.#apply(confirmed, envelope.op);
    }
    this.#version += msg.ops.length;

    const ownBatch = msg.clientId === selfClientId;
    let remoteOps: O[] = [];
    if (ownBatch) {
      const acknowledged = new Set(msg.ops.map((envelope) => envelope.id));
      this.#pending = this.#pending.filter((envelope) => !acknowledged.has(envelope.id));
    } else {
      remoteOps = msg.ops.map((envelope) => envelope.op);
    }
    this.#view = { confirmed, displayed: this.#project(confirmed) };
    this.#notify();
    return { applied: true, needsResync: false, remoteOps };
  }

  /** Drops pending ops by id (the room rejected them, or reported them as duplicates). */
  reject(ids: string[]): void {
    const view = this.#view;
    const dropped = new Set(ids);
    const next = this.#pending.filter((envelope) => !dropped.has(envelope.id));
    if (next.length === this.#pending.length) return;
    this.#pending = next;
    if (view !== null)
      this.#view = { confirmed: view.confirmed, displayed: this.#project(view.confirmed) };
    this.#notify();
  }

  /** Pending ops to resend after reconnecting (after a snapshot has been loaded). */
  unsentAfterReconnect(): OpEnvelope<O>[] {
    return [...this.#pending];
  }

  subscribe(listener: (displayed: D) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #requireView(): { confirmed: D; displayed: D } {
    if (this.#view === null) throw new Error("DocSync: no snapshot loaded yet");
    return this.#view;
  }

  /** `confirmed` with every pending op applied on top, in order. */
  #project(confirmed: D): D {
    let displayed = confirmed;
    for (const envelope of this.#pending) {
      displayed = this.#apply(displayed, envelope.op);
    }
    return displayed;
  }

  #notify(): void {
    const view = this.#view;
    if (view === null) return;
    for (const listener of this.#listeners) listener(view.displayed);
  }
}
