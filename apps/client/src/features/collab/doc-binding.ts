/**
 * DocBinding: keeps one editor document in sync with the room.
 *
 * - Local change in the store: normalize both sides, diff against what the room has displayed,
 *   queue the ops in DocSync and send them (at most OPS_PER_MESSAGE per message).
 * - Remote ops, snapshots and rejects: DocSync folds them into the confirmed state, the undo
 *   history is rebased over remote ops, and the store is set to the displayed state. The store
 *   write is never seen as a local change.
 * - Viewers: local changes are reverted, nothing is sent.
 *
 * The store never holds anything the room does not know about, apart from ops still pending.
 */

import {
  DocSync,
  jsonEqual,
  type AnyOp,
  type DocKey,
  type OpEnvelope,
} from "@mantinebuilder/collab";
import { useCollabStore } from "./collab-store";
import { OPS_PER_MESSAGE } from "./room-config";
import type { RoomDocBinding, RoomSession } from "./room-session";

/** How one kind of document (page or theme) reads, writes and diffs in its editor store. */
export interface DocStoreAdapter<D, O extends AnyOp> {
  apply: (doc: D, op: O) => D;
  /** Both inputs are normalized. The result applied to `before` must equal `after`. */
  diff: (before: D, after: D) => O[];
  /** Canonical form. The store and the room are compared in this form. */
  normalize: (doc: D) => D;
  /** The store's document right now (not normalized) */
  read: () => D;
  /**
   * Sets the store from the room, without recording it as a local change or in the undo history.
   * `first` is true for the first snapshot of the document.
   */
  write: (doc: D, first: boolean) => void;
  /** Subscribes to store changes of this document. Returns the unsubscribe. */
  observe: (listener: () => void) => () => void;
  /** Applies remote ops to the stored undo and redo states, so undo keeps only local changes */
  rebase: (ops: O[]) => void;
  /** False for viewers: their local changes are reverted instead of sent */
  canEdit: () => boolean;
  /** Called after local ops were queued (the store can clear its dirty flag) */
  onLocalSynced: () => void;
  /** The document was deleted in the room */
  onDeleted: () => void;
}

/** A fresh operation id. `crypto.randomUUID` needs a secure context, so it has a fallback. */
export function newOpId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const random = () =>
    Math.floor(Math.random() * 0x100000000)
      .toString(16)
      .padStart(8, "0");
  return `${random()}-${random()}-${random()}-${random()}`;
}

export class DocBinding<D, O extends AnyOp> implements RoomDocBinding {
  readonly docKey: DocKey;
  readonly #sync: DocSync<D, O>;
  readonly #adapter: DocStoreAdapter<D, O>;
  readonly #session: RoomSession;
  #loaded = false;
  /** True while the binding writes the store, so the store observer ignores that write */
  #applying = false;
  #stopObserving: (() => void) | null = null;
  #unsubscribe: (() => void) | null = null;
  #detached = false;
  /** Pending ops that a REST save already contains; the room confirms them with its snapshot */
  #restSaved = new Set<string>();

  constructor(opts: {
    docKey: DocKey;
    adapter: DocStoreAdapter<D, O>;
    session: RoomSession;
    createId?: () => string;
  }) {
    this.docKey = opts.docKey;
    this.#adapter = opts.adapter;
    this.#session = opts.session;
    this.#sync = new DocSync<D, O>({
      apply: opts.adapter.apply,
      createId: opts.createId ?? newOpId,
    });
  }

  /** Operations sent (or waiting to be sent) and not yet acknowledged by the room */
  get pendingCount(): number {
    return this.#sync.pending.length;
  }

  /** The room's view of the document (normalized), once the first snapshot arrived */
  get displayed(): D | null {
    return this.#sync.ready ? this.#adapter.normalize(this.#sync.displayed) : null;
  }

  /** Starts observing the store and subscribes to the document in the room. */
  attach(): void {
    if (this.#detached) return;
    this.#stopObserving = this.#adapter.observe(() => this.#onStoreChange());
    this.#unsubscribe = this.#session.subscribe(this);
  }

  /** Stops observing and unsubscribes. Pending ops are dropped with the binding. */
  detach(): void {
    this.#detached = true;
    this.#stopObserving?.();
    this.#stopObserving = null;
    this.#unsubscribe?.();
    this.#unsubscribe = null;
  }

  // ─── Room events (called by RoomSession) ──────────────────────────

  snapshot(state: unknown, version: number): void {
    if (this.#detached) return;
    const first = !this.#loaded;
    this.#loaded = true;
    if (this.#restSaved.size > 0) {
      // The snapshot holds what the REST save wrote, so those ops are no longer needed
      this.#sync.reject([...this.#restSaved]);
      this.#restSaved.clear();
    }
    this.#sync.loadSnapshot(this.#adapter.normalize(state as D), version);
    this.#reconcile(first);
    // Ops the room may not have seen yet (after a reconnect or a resync). Duplicates are rejected.
    this.#resend();
    this.#session.notifyPending();
  }

  ops(message: { fromVersion: number; ops: OpEnvelope[]; clientId: string }): void {
    if (this.#detached) return;
    if (!this.#sync.ready) {
      this.#session.send({ type: "sync", doc: this.docKey });
      return;
    }
    const result = this.#sync.receiveOps(
      {
        fromVersion: message.fromVersion,
        ops: message.ops as OpEnvelope<O>[],
        clientId: message.clientId,
      },
      this.#session.selfClientId ?? "",
    );
    if (result.needsResync) {
      this.#session.send({ type: "sync", doc: this.docKey });
      return;
    }
    if (result.remoteOps.length > 0) {
      this.#applying = true;
      try {
        this.#adapter.rebase(result.remoteOps);
      } finally {
        this.#applying = false;
      }
    }
    this.#reconcile(false);
    this.#session.notifyPending();
  }

  rejected(ids: string[]): void {
    if (this.#detached) return;
    this.#sync.reject(ids);
    this.#reconcile(false);
    this.#session.notifyPending();
  }

  deleted(): void {
    if (this.#detached) return;
    this.#adapter.onDeleted();
    this.detach();
  }

  /**
   * A REST save wrote the whole document, pending ops included. They are dropped when the room's
   * next snapshot (which contains the save) arrives, so nothing is applied twice.
   */
  markRestSaved(): void {
    if (this.#detached || !this.#sync.ready) return;
    this.#restSaved = new Set(this.#sync.pending.map((envelope) => envelope.id));
  }

  // ─── Store events ─────────────────────────────────────────────────

  #onStoreChange(): void {
    if (this.#applying || this.#detached || !this.#sync.ready) return;
    const current = this.#adapter.normalize(this.#adapter.read());
    const base = this.#adapter.normalize(this.#sync.displayed);
    if (jsonEqual(current, base)) return;

    if (!this.#adapter.canEdit()) {
      // Viewers cannot change the room: show the room's state again
      this.#reconcile(false);
      return;
    }

    const ops = this.#adapter.diff(base, current);
    if (ops.length === 0) {
      this.#reconcile(false);
      return;
    }
    const envelopes = this.#sync.local(ops);
    this.#send(envelopes);
    this.#adapter.onLocalSynced();
    useCollabStore.getState().markEditing(Date.now());
    this.#session.notifyPending();
  }

  // ─── Helpers ──────────────────────────────────────────────────────

  /** Sets the store to the displayed document, unless it already shows that. */
  #reconcile(first: boolean): void {
    if (!this.#sync.ready) return;
    const wanted = this.#adapter.normalize(this.#sync.displayed);
    if (!first && jsonEqual(this.#adapter.normalize(this.#adapter.read()), wanted)) return;
    this.#applying = true;
    try {
      this.#adapter.write(wanted, first);
    } finally {
      this.#applying = false;
    }
  }

  #resend(): void {
    const pending = this.#sync.unsentAfterReconnect();
    if (pending.length > 0) this.#send(pending);
  }

  #send(envelopes: readonly OpEnvelope<O>[]): void {
    for (let start = 0; start < envelopes.length; start += OPS_PER_MESSAGE) {
      this.#session.send({
        type: "ops",
        doc: this.docKey,
        ops: envelopes.slice(start, start + OPS_PER_MESSAGE) as OpEnvelope[],
      });
    }
  }
}
