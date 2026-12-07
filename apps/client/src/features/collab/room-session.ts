/**
 * RoomSession: one WebSocket to a project room, shared by every open document of the project.
 *
 * It owns the protocol: it parses server frames, answers the heartbeat, resubscribes on every
 * welcome (a new socket gets a new clientId), and routes snapshots, ops and rejects to the
 * document bindings. It mirrors the connection and the roster into the collab store.
 *
 * The socket is injected (`attach`), so the same class runs in the browser (PartySocket) and in
 * tests (a fake socket). It never throws into the socket's event listeners.
 */

import {
  parseServerMessage,
  type ClientMessage,
  type DocKey,
  type OpEnvelope,
  type Peer,
  type PresenceState,
  type ServerMessage,
} from "@mantinebuilder/collab";
import { useCollabStore } from "./collab-store";
import { OFFLINE_FALLBACK_MS, ROOM_HEARTBEAT_MS } from "./room-config";

/** The heartbeat frame. The server answers it at the socket level (auto-response). */
export const HEARTBEAT_FRAME = '{"type":"ping"}';
const PONG_FRAME = '{"type":"pong"}';

/** Outgoing frames. PartySocket satisfies this. */
export interface RoomSocket {
  send(text: string): void;
}

/** What a document binding needs from the session. Implemented by DocBinding. */
export interface RoomDocBinding {
  readonly docKey: DocKey;
  /** Operations not yet acknowledged by the room */
  readonly pendingCount: number;
  snapshot(state: unknown, version: number): void;
  ops(message: { fromVersion: number; ops: OpEnvelope[]; clientId: string }): void;
  rejected(ids: string[], reason: string): void;
  deleted(): void;
  /** A REST save wrote the document: its pending ops are dropped on the next snapshot */
  markRestSaved(): void;
}

/** A problem the user should hear about (rejects, server errors). Duplicates are silent. */
export type RoomNotice =
  | { kind: "rejected"; docKey: DocKey; reason: string }
  | { kind: "server-error"; code: string; message: string };

export interface RoomSessionOptions {
  now?: () => number;
  setInterval?: (callback: () => void, ms: number) => unknown;
  clearInterval?: (handle: unknown) => void;
  setTimeout?: (callback: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
  onNotice?: (notice: RoomNotice) => void;
  onPeerJoin?: (peer: Peer) => void;
  onPeerLeave?: (peer: Peer) => void;
  log?: (message: string, detail?: unknown) => void;
}

export class RoomSession {
  readonly #now: () => number;
  readonly #setInterval: (callback: () => void, ms: number) => unknown;
  readonly #clearInterval: (handle: unknown) => void;
  readonly #setTimeout: (callback: () => void, ms: number) => unknown;
  readonly #clearTimeout: (handle: unknown) => void;
  readonly #options: RoomSessionOptions;
  readonly #bindings = new Map<DocKey, RoomDocBinding>();

  #socket: RoomSocket | null = null;
  #self: Peer | null = null;
  /** True between a welcome and the socket closing */
  #connected = false;
  #heartbeat: unknown = null;
  #offlineTimer: unknown = null;
  #closed = false;

  constructor(options: RoomSessionOptions = {}) {
    this.#options = options;
    this.#now = options.now ?? (() => Date.now());
    this.#setInterval = options.setInterval ?? ((cb, ms) => globalThis.setInterval(cb, ms));
    this.#clearInterval = options.clearInterval ?? ((h) => globalThis.clearInterval(h as never));
    this.#setTimeout = options.setTimeout ?? ((cb, ms) => globalThis.setTimeout(cb, ms));
    this.#clearTimeout = options.clearTimeout ?? ((h) => globalThis.clearTimeout(h as never));
  }

  /** The identity the room gave this socket, or null before the first welcome. */
  get self(): Peer | null {
    return this.#self;
  }

  get selfClientId(): string | null {
    return this.#self?.clientId ?? null;
  }

  get connected(): boolean {
    return this.#connected;
  }

  /** Sum of the bindings' unacknowledged ops. */
  get pendingCount(): number {
    let total = 0;
    for (const binding of this.#bindings.values()) total += binding.pendingCount;
    return total;
  }

  /** Attaches the outgoing side of the socket. */
  attach(socket: RoomSocket): void {
    this.#socket = socket;
  }

  // ─── Socket events ────────────────────────────────────────────────

  /** The socket connected (or reconnected). The room's welcome follows and resubscribes. */
  handleOpen(): void {
    if (this.#closed) return;
    this.#clearOfflineTimer();
    useCollabStore.getState().setStatus("connecting");
    this.#stopHeartbeat();
    this.#heartbeat = this.#setInterval(() => {
      this.#safeSend(HEARTBEAT_FRAME);
    }, ROOM_HEARTBEAT_MS);
  }

  handleClose(): void {
    if (this.#closed) return;
    this.#connected = false;
    this.#stopHeartbeat();
    useCollabStore.getState().setStatus("offline");
    this.#clearOfflineTimer();
    this.#offlineTimer = this.#setTimeout(() => {
      this.#offlineTimer = null;
      if (!this.#connected) useCollabStore.getState().setOfflineLong(true);
    }, OFFLINE_FALLBACK_MS);
  }

  /** Accepts a raw frame from the socket. Never throws; invalid frames are logged and dropped. */
  handleMessage(data: unknown): void {
    if (this.#closed) return;
    try {
      if (typeof data !== "string") {
        this.#log("binary frame ignored");
        return;
      }
      if (data === PONG_FRAME) return;
      const parsed = this.#parse(data);
      if (parsed) this.#route(parsed);
    } catch (error) {
      this.#log("frame failed", error);
    }
  }

  // ─── Documents and sending ────────────────────────────────────────

  /** A REST save of this document happened while the room could not take the ops */
  markRestSaved(docKey: DocKey): void {
    this.#bindings.get(docKey)?.markRestSaved();
  }

  /** Registers a document binding. It subscribes now if connected, else after the next welcome. */
  subscribe(binding: RoomDocBinding): () => void {
    this.#bindings.set(binding.docKey, binding);
    if (this.#connected) this.send({ type: "subscribe", doc: binding.docKey });
    return () => {
      if (this.#bindings.get(binding.docKey) !== binding) return;
      this.#bindings.delete(binding.docKey);
      if (this.#connected) this.send({ type: "unsubscribe", doc: binding.docKey });
      this.notifyPending();
    };
  }

  binding(docKey: DocKey): RoomDocBinding | undefined {
    return this.#bindings.get(docKey);
  }

  /** Sends a protocol message. Returns false when offline (the caller keeps its ops pending). */
  send(message: ClientMessage): boolean {
    if (!this.#connected) return false;
    return this.#safeSend(JSON.stringify(message));
  }

  sendPresence(state: PresenceState): boolean {
    return this.send({ type: "presence", state });
  }

  /** Publishes the pending count to the collab store (the status chip shows it). */
  notifyPending(): void {
    useCollabStore.getState().setPendingOps(this.pendingCount);
  }

  /** Stops the heartbeat and timers. The socket itself is closed by its owner. */
  close(): void {
    this.#closed = true;
    this.#connected = false;
    this.#stopHeartbeat();
    this.#clearOfflineTimer();
    this.#socket = null;
  }

  // ─── Internals ────────────────────────────────────────────────────

  #route(message: ServerMessage): void {
    const store = useCollabStore.getState();
    switch (message.type) {
      case "welcome":
        this.#onWelcome(message);
        return;
      case "snapshot":
        this.#bindings.get(message.doc)?.snapshot(message.state, message.version);
        return;
      case "ops":
        this.#bindings.get(message.doc)?.ops(message);
        return;
      case "reject": {
        const binding = this.#bindings.get(message.doc);
        binding?.rejected(message.ids, message.reason);
        if (message.reason !== "duplicate") {
          this.#options.onNotice?.({
            kind: "rejected",
            docKey: message.doc,
            reason: message.reason,
          });
        }
        return;
      }
      case "peer.join":
        this.#onPeerJoin(message.peer);
        return;
      case "peer.leave":
        this.#onPeerLeave(message.clientId);
        return;
      case "presence":
        store.setPresence(message.clientId, message.state, this.#now());
        return;
      case "error":
        this.#onError(message.code, message.message);
        return;
    }
  }

  #onWelcome(message: Extract<ServerMessage, { type: "welcome" }>): void {
    this.#self = message.self;
    this.#connected = true;
    this.#clearOfflineTimer();
    const store = useCollabStore.getState();
    store.setRoster(message.self, message.peers, this.#now());
    store.setOfflineLong(false);
    store.setStatus("online");
    // A new socket has no subscriptions: resubscribe every open document.
    for (const binding of this.#bindings.values()) {
      this.send({ type: "subscribe", doc: binding.docKey });
    }
  }

  #onPeerJoin(peer: Peer): void {
    const store = useCollabStore.getState();
    const known = store.self?.clientId === peer.clientId || peer.clientId in store.peers;
    store.upsertPeer(peer);
    if (peer.clientId === this.#self?.clientId) this.#self = peer;
    if (!known && peer.clientId !== this.#self?.clientId) this.#options.onPeerJoin?.(peer);
  }

  #onPeerLeave(clientId: string): void {
    const store = useCollabStore.getState();
    const entry = store.peers[clientId];
    store.removePeer(clientId);
    if (entry) this.#options.onPeerLeave?.(entry.peer);
  }

  #onError(code: string, message: string): void {
    if (code === "DOC_DELETED") {
      this.#bindings.get(message as DocKey)?.deleted();
      return;
    }
    this.#options.onNotice?.({ kind: "server-error", code, message });
    this.#log(`server error ${code}`, message);
  }

  #parse(frame: string): ServerMessage | null {
    let json: unknown;
    try {
      json = JSON.parse(frame);
    } catch {
      this.#log("frame is not JSON");
      return null;
    }
    let result: ReturnType<typeof parseServerMessage>;
    try {
      result = parseServerMessage(json);
    } catch {
      this.#log("frame failed validation");
      return null;
    }
    if (!result.ok) {
      this.#log("invalid server frame", result.error);
      return null;
    }
    return result.value;
  }

  #safeSend(text: string): boolean {
    try {
      this.#socket?.send(text);
      return this.#socket !== null;
    } catch {
      return false;
    }
  }

  #stopHeartbeat(): void {
    if (this.#heartbeat !== null) this.#clearInterval(this.#heartbeat);
    this.#heartbeat = null;
  }

  #clearOfflineTimer(): void {
    if (this.#offlineTimer !== null) this.#clearTimeout(this.#offlineTimer);
    this.#offlineTimer = null;
  }

  #log(message: string, detail?: unknown): void {
    if (!import.meta.env.DEV) return;
    (this.#options.log ?? console.warn)(`[collab] ${message}`, detail ?? "");
  }
}
