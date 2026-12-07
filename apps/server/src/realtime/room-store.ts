import type { AnyOp, DocKey, OpEnvelope } from "@mantinebuilder/collab";
import type { WalBatch } from "./doc-replay";
import { DEDUPE_WINDOW } from "./limits";

/*
 * Durable state of a room kept in the Durable Object's SQLite storage (not D1):
 *
 * - doc_meta: the version the D1 row of each doc was last written at (`flushed_version`).
 * - wal: every accepted batch since then, plus the batches that still cover the duplicate window.
 *   One row per batch (not per op), so the write cost stays small on the free plan.
 *
 * Batches are written before the ops are broadcast, so an acknowledged op survives eviction. On
 * reload the doc is rebuilt from D1 plus this log (see doc-replay.ts).
 */

type FlushedRow = { flushed_version: number };
type BatchRow = {
  from_version: number;
  to_version: number;
  dedupe_key: string;
  user_id: string;
  ops: string;
};
type MaxRow = { max_to: number | null };
type PendingRow = { doc: string };

export class RoomStore {
  readonly #storage: DurableObjectStorage;

  constructor(storage: DurableObjectStorage) {
    this.#storage = storage;
  }

  /** Creates the tables. Idempotent. Call once when the object starts. */
  init(): void {
    const sql = this.#storage.sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS doc_meta (doc TEXT PRIMARY KEY, flushed_version INTEGER NOT NULL)",
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS wal (seq INTEGER PRIMARY KEY AUTOINCREMENT, doc TEXT NOT NULL, from_version INTEGER NOT NULL, to_version INTEGER NOT NULL, dedupe_key TEXT NOT NULL, user_id TEXT NOT NULL, ops TEXT NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS wal_doc_seq ON wal (doc, seq)");
  }

  /** Version the D1 row holds, or 0 when the doc was never flushed. */
  flushedVersion(doc: DocKey): number {
    const row = this.#storage.sql
      .exec<FlushedRow>("SELECT flushed_version FROM doc_meta WHERE doc = ?", doc)
      .toArray()[0];
    return row?.flushed_version ?? 0;
  }

  /** Logged batches of a doc, oldest first. */
  batches(doc: DocKey): WalBatch[] {
    return this.#storage.sql
      .exec<BatchRow>(
        "SELECT from_version, to_version, dedupe_key, user_id, ops FROM wal WHERE doc = ? ORDER BY seq",
        doc,
      )
      .toArray()
      .map((row) => ({
        fromVersion: row.from_version,
        toVersion: row.to_version,
        dedupeKey: row.dedupe_key,
        userId: row.user_id,
        ops: JSON.parse(row.ops) as OpEnvelope<AnyOp>[],
      }));
  }

  /** Highest version this room has ever stored for the doc (flushed or logged). */
  maxVersion(doc: DocKey): number {
    const row = this.#storage.sql
      .exec<MaxRow>("SELECT MAX(to_version) AS max_to FROM wal WHERE doc = ?", doc)
      .toArray()[0];
    return Math.max(this.flushedVersion(doc), row?.max_to ?? 0);
  }

  /** Logs one accepted batch. Must run before the batch is broadcast. */
  append(doc: DocKey, batch: WalBatch): void {
    this.#storage.sql.exec(
      "INSERT INTO wal (doc, from_version, to_version, dedupe_key, user_id, ops) VALUES (?, ?, ?, ?, ?, ?)",
      doc,
      batch.fromVersion,
      batch.toVersion,
      batch.dedupeKey,
      batch.userId,
      JSON.stringify(batch.ops),
    );
  }

  /**
   * Records that D1 now holds the doc at `version`. Drops the log batches that are both flushed
   * and older than the duplicate window.
   */
  commitFlush(doc: DocKey, version: number): void {
    this.#storage.transactionSync(() => {
      this.#setFlushed(doc, version);
      this.#storage.sql.exec(
        "DELETE FROM wal WHERE doc = ? AND to_version <= ?",
        doc,
        version - DEDUPE_WINDOW,
      );
    });
  }

  /**
   * Records that D1 now holds the doc at `version` after an outside write (a REST save). The
   * whole log of the doc is superseded, so it is removed.
   */
  clear(doc: DocKey, version: number): void {
    this.#storage.transactionSync(() => {
      this.#storage.sql.exec("DELETE FROM wal WHERE doc = ?", doc);
      this.#setFlushed(doc, version);
    });
  }

  /** Removes everything stored for a doc (it was deleted). */
  forget(doc: DocKey): void {
    this.#storage.transactionSync(() => {
      this.#storage.sql.exec("DELETE FROM wal WHERE doc = ?", doc);
      this.#storage.sql.exec("DELETE FROM doc_meta WHERE doc = ?", doc);
    });
  }

  /** Docs with logged ops that D1 does not hold yet. */
  pendingDocs(): DocKey[] {
    return this.#storage.sql
      .exec<PendingRow>(
        "SELECT DISTINCT w.doc AS doc FROM wal w LEFT JOIN doc_meta m ON m.doc = w.doc WHERE w.to_version > COALESCE(m.flushed_version, 0)",
      )
      .toArray()
      .map((row) => row.doc as DocKey);
  }

  #setFlushed(doc: DocKey, version: number): void {
    this.#storage.sql.exec(
      "INSERT INTO doc_meta (doc, flushed_version) VALUES (?, ?) ON CONFLICT(doc) DO UPDATE SET flushed_version = excluded.flushed_version",
      doc,
      version,
    );
  }
}
