/**
 * An in-memory room for tests. It speaks the protocol of the Worker's ProjectRoom (welcome,
 * subscribe, snapshot, ops, reject, sync) on top of the same RoomDocState the Durable Object uses.
 * Each connection has two FIFO queues (client to room, room to client), so a test can deliver
 * them in any interleaving while every connection keeps its order, as a WebSocket does.
 */

import {
  parseClientMessage,
  RoomDocState,
  type AnyOp,
  type DocKey,
  type OpEnvelope,
  type Peer,
  type ServerMessage,
} from "@mantinebuilder/collab";

export interface FakeConnection {
  readonly id: string;
  readonly userId: string;
  readonly role: Peer["role"];
  readonly peer: Peer;
  readonly toServer: string[];
  readonly toClient: string[];
  readonly subscriptions: Set<DocKey>;
  open: boolean;
}

export class FakeRoom<D, O extends AnyOp> {
  readonly room: RoomDocState<D, O>;
  readonly docKey: DocKey;
  readonly connections = new Map<string, FakeConnection>();
  #nextClient = 1;

  constructor(opts: {
    docKey: DocKey;
    state: D;
    apply: (doc: D, op: O) => D;
    dedupeWindow?: number;
  }) {
    this.docKey = opts.docKey;
    this.room = new RoomDocState<D, O>({
      apply: opts.apply,
      state: opts.state,
      dedupeWindow: opts.dedupeWindow ?? 10_000,
    });
  }

  /** Opens a socket for a person. The welcome is queued for the client. */
  connect(connectionId: string, userId: string, role: Peer["role"]): FakeConnection {
    const clientId = `c${this.#nextClient++}`;
    const peer: Peer = {
      clientId,
      userId,
      name: userId,
      avatarUrl: null,
      color: "#1C7ED6",
      role,
    };
    const connection: FakeConnection = {
      id: connectionId,
      userId,
      role,
      peer,
      toServer: [],
      toClient: [],
      subscriptions: new Set(),
      open: true,
    };
    this.connections.set(connectionId, connection);
    connection.toClient.push(
      JSON.stringify({ type: "welcome", self: peer, peers: [] } satisfies ServerMessage),
    );
    return connection;
  }

  /** The socket closed: in-flight frames are lost, and the room forgets the subscriptions. */
  disconnect(connectionId: string): void {
    const connection = this.connections.get(connectionId);
    if (!connection) return;
    connection.open = false;
    connection.toServer.length = 0;
    connection.toClient.length = 0;
    connection.subscriptions.clear();
    this.connections.delete(connectionId);
  }

  /** Handles the next client frame of one connection. Returns false when there is none. */
  processNext(connectionId: string): boolean {
    const connection = this.connections.get(connectionId);
    const frame = connection?.toServer.shift();
    if (!connection || frame === undefined) return false;
    this.#handle(connection, frame);
    return true;
  }

  #handle(connection: FakeConnection, frame: string): void {
    const parsed = parseClientMessage(JSON.parse(frame));
    if (!parsed.ok) throw new Error(`fake room: client frame rejected: ${parsed.error}`);
    const message = parsed.value;
    switch (message.type) {
      case "subscribe":
        if (message.doc !== this.docKey) return;
        connection.subscriptions.add(message.doc);
        this.#send(connection, this.#snapshot());
        return;
      case "unsubscribe":
        connection.subscriptions.delete(message.doc);
        return;
      case "sync":
        if (connection.subscriptions.has(message.doc)) this.#send(connection, this.#snapshot());
        return;
      case "ops":
        this.#applyOps(connection, message.ops as OpEnvelope<O>[]);
        return;
      case "presence":
        return;
    }
  }

  #applyOps(connection: FakeConnection, ops: OpEnvelope<O>[]): void {
    if (connection.role === "viewer") {
      this.#send(connection, {
        type: "reject",
        doc: this.docKey,
        ids: ops.map((op) => op.id),
        reason: "read-only",
      });
      return;
    }
    const result = this.room.applyBatch(connection.userId, ops);
    if (result.accepted.length > 0) {
      const message: ServerMessage = {
        type: "ops",
        doc: this.docKey,
        fromVersion: result.fromVersion,
        ops: result.accepted as OpEnvelope[],
        clientId: connection.peer.clientId,
      };
      for (const other of this.connections.values()) {
        if (other.subscriptions.has(this.docKey)) this.#send(other, message);
      }
    }
    if (result.duplicates.length > 0) {
      this.#send(connection, {
        type: "reject",
        doc: this.docKey,
        ids: result.duplicates,
        reason: "duplicate",
      });
    }
  }

  #snapshot(): ServerMessage {
    return {
      type: "snapshot",
      doc: this.docKey,
      version: this.room.version,
      state: this.room.state as never,
    };
  }

  #send(connection: FakeConnection, message: ServerMessage): void {
    connection.toClient.push(JSON.stringify(message));
  }
}
