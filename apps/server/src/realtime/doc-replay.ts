import {
  RoomDocState,
  applyOp,
  type AnyOp,
  type OpEnvelope,
  type PageDoc,
  type ThemeDoc,
} from "@mantinebuilder/collab";

export type RoomState = PageDoc | ThemeDoc;

/** Generic apply used by every room doc (dispatches on the op kind, no-op on a kind mismatch). */
export const applyAnyOp = (doc: RoomState, op: AnyOp): RoomState => applyOp(doc, op);

/** One accepted batch as kept in the room's write-ahead log (accepted ops only, in order). */
export interface WalBatch {
  /** Version before the first op of the batch. */
  fromVersion: number;
  /** Version after the last op: fromVersion + ops.length. */
  toVersion: number;
  /** Duplicate-detection key: the editing user's id, stable across reconnects. */
  dedupeKey: string;
  /** User who made the batch, recorded in history when the batch is flushed. */
  userId: string;
  ops: OpEnvelope<AnyOp>[];
}

export interface RehydrateInput {
  /** The doc as stored in D1 at `flushedVersion`. */
  state: RoomState;
  flushedVersion: number;
  /** Log batches, oldest first, contiguous. Some may end at or before `flushedVersion`. */
  batches: readonly WalBatch[];
  dedupeWindow: number;
}

/**
 * Rebuilds a room doc after the Durable Object lost its memory. The D1 state is the base. Batches
 * after `flushedVersion` are applied again. Older batches are replayed for duplicate detection
 * only (their effect is already in the D1 state), using a skipping apply.
 *
 * Throws when the log is not contiguous or does not match the flushed version.
 */
export function rehydrateRoom(input: RehydrateInput): RoomDocState<RoomState, AnyOp> {
  const { state, flushedVersion, batches, dedupeWindow } = input;
  let skipping = false;
  const first = batches[0];
  if (first !== undefined && first.fromVersion > flushedVersion) {
    throw new Error(
      `WAL starts at ${first.fromVersion}, after the flushed version ${flushedVersion}`,
    );
  }

  const room = new RoomDocState<RoomState, AnyOp>({
    apply: (doc, op) => (skipping ? doc : applyAnyOp(doc, op)),
    state,
    version: first?.fromVersion ?? flushedVersion,
    dedupeWindow,
  });

  let expected = room.version;
  for (const batch of batches) {
    if (batch.fromVersion !== expected) {
      throw new Error(`WAL gap: expected version ${expected}, found ${batch.fromVersion}`);
    }
    if (batch.fromVersion < flushedVersion && batch.toVersion > flushedVersion) {
      throw new Error("WAL batch straddles the flushed version");
    }
    skipping = batch.toVersion <= flushedVersion;
    const result = room.applyBatch(batch.dedupeKey, batch.ops);
    skipping = false;
    if (result.duplicates.length > 0 || result.accepted.length !== batch.ops.length) {
      throw new Error("WAL batch does not replay cleanly");
    }
    expected = batch.toVersion;
  }

  const finalVersion = batches.length > 0 ? expected : flushedVersion;
  if (finalVersion < flushedVersion) {
    throw new Error(`WAL ends at ${finalVersion}, before the flushed version ${flushedVersion}`);
  }
  if (room.version !== finalVersion) {
    throw new Error(`WAL replay reached ${room.version}, expected ${finalVersion}`);
  }
  room.markClean();
  return room;
}
