import { DurableObject } from "cloudflare:workers";
import {
  RoomDocState,
  colorForUser,
  type AnyOp,
  type DocKey,
  type OpEnvelope,
  type Peer,
  type PresenceState,
  type ServerMessage,
} from "@mantinebuilder/collab";
import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { project } from "../db/schema";
import type { Env } from "../env";
import { getProjectRole } from "../lib/access";
import { logger } from "../lib/logger";
import { fitPresence, readAttachment, type SocketAttachment } from "./attachment";
import { parseRoomNotice, type RoomEvent } from "./events";
import { parseFrame } from "./frames";
import { applyAnyOp, rehydrateRoom, type RoomState, type WalBatch } from "./doc-replay";
import { readDoc, writeDoc } from "./doc-store";
import {
  decodePeerHeader,
  PEER_HEADER,
  PROJECT_HEADER,
  toRoomRole,
  type RoomPeerHeader,
} from "./peer-headers";
import {
  CLOSE_ACCESS_REVOKED,
  CLOSE_NO_SESSION,
  DEDUPE_WINDOW,
  FLUSH_DELAY_MS,
  FLUSH_RETRY_MS,
  MAX_SUBSCRIPTIONS,
  PRESENCE_MIN_INTERVAL_MS,
} from "./limits";
import { RoomStore } from "./room-store";

/** A doc held in memory. Its D1 row may lag behind (`dirty`) until the next flush. */
interface LoadedDoc {
  room: RoomDocState<RoomState, AnyOp>;
  dirty: boolean;
  /** Editor of the latest logged batch, recorded in history when the doc is flushed. */
  lastUserId: string | null;
}

/**
 * One Durable Object per project: the realtime room. Clients subscribe to docs (pages and
 * themes), send ops, and get them back in arrival order with a version. Ops are logged in the
 * object's SQLite storage before they are broadcast, and flushed to D1 about two seconds later.
 *
 * Hibernation: no timers are kept. Sockets carry their identity and subscriptions in their
 * attachments. A doc that the object has lost is rebuilt from D1 plus its log (doc-replay.ts),
 * so the version a client holds stays valid after eviction.
 *
 * Every handler runs through one serial queue (`#run`). Ops are never applied concurrently with a
 * flush or a reload.
 */
export class ProjectRoom extends DurableObject<Env> {
  readonly #store: RoomStore;
  readonly #docs = new Map<DocKey, LoadedDoc>();
  /** clientIds whose departure was already broadcast (a kicked socket also reports a close). */
  readonly #departed = new Set<string>();
  #projectId: string | null = null;
  #alarmArmed = false;
  #chain: Promise<unknown> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#store = new RoomStore(ctx.storage);
    // The client's heartbeat is answered without waking the object.
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'),
    );
    void ctx.blockConcurrencyWhile(async () => {
      this.#store.init();
      this.#projectId = (await ctx.storage.get<string>("projectId")) ?? null;
      this.#alarmArmed = (await ctx.storage.getAlarm()) !== null;
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (
      url.pathname === "/connect" &&
      request.headers.get("upgrade")?.toLowerCase() === "websocket"
    ) {
      return this.#connect(request);
    }
    if (url.pathname === "/notify" && request.method === "POST") {
      return this.#notify(request);
    }
    return new Response("Not Found", { status: 404 });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    try {
      await this.#run(() => this.#onFrame(ws, message));
    } catch (error) {
      logger.error("[room] message failed:", error);
      this.#send(ws, {
        type: "error",
        code: "INTERNAL",
        message: "The server could not process that message",
      });
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    await this.#guard("close", () => this.#leave(ws));
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.#guard("socket error", () => this.#leave(ws));
  }

  override async alarm(): Promise<void> {
    this.#alarmArmed = false;
    await this.#guard("flush", () => this.#flushPending());
  }

  // -------------------------------------------------------------------------------------------
  // HTTP entry points (only the Worker route and the REST notifications reach them)
  // -------------------------------------------------------------------------------------------

  async #connect(request: Request): Promise<Response> {
    const header = decodePeerHeader(request.headers.get(PEER_HEADER));
    const projectId = request.headers.get(PROJECT_HEADER);
    if (!header || !projectId) {
      return new Response("Bad room request", { status: 400 });
    }
    return this.#run(async () => {
      await this.#setProjectId(projectId);
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      const peer = toPeer(header);
      const attachment: SocketAttachment = {
        clientId: peer.clientId,
        peer,
        subscriptions: [],
        presence: null,
        lastPresenceAt: 0,
      };
      this.ctx.acceptWebSocket(server, [peer.userId]);
      server.serializeAttachment(attachment);

      const others = this.#others(server);
      const peers = others.flatMap((ws) => {
        const other = readAttachment(ws);
        return other ? [{ ...other.peer, state: other.presence }] : [];
      });
      this.#send(server, { type: "welcome", self: peer, peers });
      this.#broadcast(others, { type: "peer.join", peer });
      return new Response(null, { status: 101, webSocket: client });
    });
  }

  async #notify(request: Request): Promise<Response> {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return new Response("Bad room notice", { status: 400 });
    }
    const notice = parseRoomNotice(body);
    if (!notice) {
      return new Response("Bad room notice", { status: 400 });
    }
    try {
      await this.#run(async () => {
        await this.#setProjectId(notice.projectId);
        await this.#applyEvent(notice.event);
      });
      return new Response(null, { status: 204 });
    } catch (error) {
      logger.error("[room] notice failed:", error);
      return new Response("Room notice failed", { status: 500 });
    }
  }

  // -------------------------------------------------------------------------------------------
  // Client messages
  // -------------------------------------------------------------------------------------------

  async #onFrame(ws: WebSocket, frame: string | ArrayBuffer): Promise<void> {
    const attachment = readAttachment(ws);
    if (!attachment) {
      safeClose(ws, CLOSE_NO_SESSION, "No session");
      return;
    }
    if (this.#departed.has(attachment.clientId)) return;

    const parsed = parseFrame(frame);
    if (!parsed.ok) {
      this.#send(ws, { type: "error", code: parsed.code, message: parsed.message });
      return;
    }
    const message = parsed.message;
    switch (message.type) {
      case "subscribe":
        return this.#subscribe(ws, attachment, message.doc);
      case "unsubscribe":
        return this.#unsubscribe(ws, attachment, message.doc);
      case "sync":
        return this.#sync(ws, attachment, message.doc);
      case "ops":
        return this.#applyOps(ws, attachment, message.doc, message.ops);
      case "presence":
        return this.#presence(ws, attachment, message.state);
    }
  }

  async #subscribe(ws: WebSocket, attachment: SocketAttachment, doc: DocKey): Promise<void> {
    if (
      !attachment.subscriptions.includes(doc) &&
      attachment.subscriptions.length >= MAX_SUBSCRIPTIONS
    ) {
      this.#send(ws, {
        type: "error",
        code: "TOO_MANY_SUBSCRIPTIONS",
        message: `At most ${MAX_SUBSCRIPTIONS} docs per connection`,
      });
      return;
    }
    const loaded = await this.#load(doc);
    if (!loaded) {
      this.#send(ws, {
        type: "error",
        code: "NOT_FOUND",
        message: `${doc} was not found in this project`,
      });
      return;
    }
    const current = readAttachment(ws);
    if (!current) return;
    if (!current.subscriptions.includes(doc)) {
      ws.serializeAttachment({ ...current, subscriptions: [...current.subscriptions, doc] });
    }
    this.#send(ws, snapshotOf(doc, loaded));
  }

  async #unsubscribe(ws: WebSocket, attachment: SocketAttachment, doc: DocKey): Promise<void> {
    if (!attachment.subscriptions.includes(doc)) return;
    ws.serializeAttachment({
      ...attachment,
      subscriptions: attachment.subscriptions.filter((item) => item !== doc),
    });
    await this.#releaseIfUnused(doc);
  }

  async #sync(ws: WebSocket, attachment: SocketAttachment, doc: DocKey): Promise<void> {
    if (!attachment.subscriptions.includes(doc)) {
      this.#send(ws, {
        type: "error",
        code: "NOT_SUBSCRIBED",
        message: `Subscribe to ${doc} first`,
      });
      return;
    }
    const loaded = await this.#load(doc);
    if (!loaded) {
      this.#send(ws, {
        type: "error",
        code: "NOT_FOUND",
        message: `${doc} was not found in this project`,
      });
      return;
    }
    this.#send(ws, snapshotOf(doc, loaded));
  }

  async #applyOps(
    ws: WebSocket,
    attachment: SocketAttachment,
    doc: DocKey,
    ops: OpEnvelope<AnyOp>[],
  ): Promise<void> {
    if (!attachment.subscriptions.includes(doc)) {
      this.#send(ws, {
        type: "error",
        code: "NOT_SUBSCRIBED",
        message: `Subscribe to ${doc} first`,
      });
      return;
    }
    if (attachment.peer.role === "viewer") {
      this.#send(ws, { type: "reject", doc, ids: ops.map((op) => op.id), reason: "read-only" });
      return;
    }
    const loaded = await this.#load(doc);
    if (!loaded) {
      this.#send(ws, {
        type: "error",
        code: "NOT_FOUND",
        message: `${doc} was not found in this project`,
      });
      return;
    }

    // The dedupe key is the user, not the socket: a reconnect resends ops under a new socket.
    const userId = attachment.peer.userId;
    const result = loaded.room.applyBatch(userId, ops);
    if (result.accepted.length > 0) {
      const fromVersion = result.fromVersion;
      const batch: WalBatch = {
        fromVersion,
        toVersion: fromVersion + result.accepted.length,
        dedupeKey: userId,
        userId,
        ops: result.accepted,
      };
      try {
        this.#store.append(doc, batch);
      } catch (error) {
        // Memory is now ahead of the log. Drop it, so the next access rebuilds from D1 and the log.
        logger.error(`[room] could not log ops for ${doc}:`, error);
        this.#docs.delete(doc);
        this.#send(ws, {
          type: "error",
          code: "STORAGE_FAILED",
          message: "Changes were not saved. Reconnect to resync.",
        });
        return;
      }
      loaded.dirty = true;
      loaded.lastUserId = userId;
      // The sender is among the subscribers: its copy of the batch is the acknowledgement.
      this.#broadcast(this.#subscribers(doc), {
        type: "ops",
        doc,
        fromVersion,
        ops: result.accepted,
        clientId: attachment.clientId,
      });
      if (!this.#alarmArmed) {
        await this.#scheduleFlush(FLUSH_DELAY_MS);
      }
    }
    if (result.duplicates.length > 0) {
      this.#send(ws, { type: "reject", doc, ids: result.duplicates, reason: "duplicate" });
    }
  }

  #presence(ws: WebSocket, attachment: SocketAttachment, state: PresenceState): void {
    const now = Date.now();
    if (now - attachment.lastPresenceAt < PRESENCE_MIN_INTERVAL_MS) return;
    const presence = fitPresence(state);
    ws.serializeAttachment({ ...attachment, presence, lastPresenceAt: now });
    this.#broadcast(this.#others(ws), {
      type: "presence",
      clientId: attachment.clientId,
      state: presence,
    });
  }

  // -------------------------------------------------------------------------------------------
  // Membership and departures
  // -------------------------------------------------------------------------------------------

  async #leave(ws: WebSocket): Promise<void> {
    const attachment = readAttachment(ws);
    if (!attachment || this.#departed.has(attachment.clientId)) return;
    this.#departed.add(attachment.clientId);

    const remaining = this.#others(ws);
    this.#broadcast(remaining, { type: "peer.leave", clientId: attachment.clientId });
    for (const doc of attachment.subscriptions) {
      await this.#releaseIfUnused(doc, ws);
    }
    if (remaining.length === 0) {
      // Last socket of the room: write everything now, then forget the departures.
      await this.#flushPending();
      this.#departed.clear();
    }
  }

  /** Re-checks every connected member against D1. Revoked sockets are closed with 4003. */
  async #syncMembers(): Promise<void> {
    const projectId = this.#requireProjectId();
    const db = getDb(this.env);
    const row = await db
      .select({ deletedAt: project.deletedAt })
      .from(project)
      .where(eq(project.id, projectId))
      .get();
    const projectGone = !row || row.deletedAt !== null;

    const roles = new Map<string, RoomPeerHeader["role"] | null>();
    const changed: Peer[] = [];
    for (const ws of this.#sockets()) {
      const attachment = readAttachment(ws);
      if (!attachment) continue;
      const userId = attachment.peer.userId;
      if (!roles.has(userId)) {
        roles.set(
          userId,
          projectGone ? null : toRoomRole(await getProjectRole(db, userId, projectId)),
        );
      }
      const role = roles.get(userId) ?? null;
      if (role === null) {
        safeClose(ws, CLOSE_ACCESS_REVOKED, "Access to this project was revoked");
        await this.#leave(ws);
        continue;
      }
      if (role !== attachment.peer.role) {
        const peer: Peer = { ...attachment.peer, role };
        ws.serializeAttachment({ ...attachment, peer });
        changed.push(peer);
      }
    }
    for (const peer of changed) {
      this.#broadcast(this.#sockets(), { type: "peer.join", peer });
    }
  }

  // -------------------------------------------------------------------------------------------
  // Documents
  // -------------------------------------------------------------------------------------------

  async #applyEvent(event: RoomEvent): Promise<void> {
    switch (event.kind) {
      case "doc-changed":
        return this.#reloadDoc(event.doc);
      case "doc-deleted":
        this.#removeDoc(event.doc);
        return;
      case "members-changed":
        return this.#syncMembers();
    }
  }

  /** The doc in memory, or rebuilt from D1 plus its log. Null when the doc is not in the project. */
  async #load(doc: DocKey): Promise<LoadedDoc | null> {
    const existing = this.#docs.get(doc);
    if (existing) return existing;

    const state = await readDoc(getDb(this.env), this.#requireProjectId(), doc);
    if (state === null) {
      this.#removeDoc(doc);
      return null;
    }
    const flushedVersion = this.#store.flushedVersion(doc);
    const batches = this.#store.batches(doc);
    const room = rehydrateRoom({ state, flushedVersion, batches, dedupeWindow: DEDUPE_WINDOW });
    const loaded: LoadedDoc = {
      room,
      dirty: room.version > flushedVersion,
      lastUserId: batches.at(-1)?.userId ?? null,
    };
    this.#docs.set(doc, loaded);
    return loaded;
  }

  /** A REST handler changed the doc in D1. Reload it, bump the version, and resync subscribers. */
  async #reloadDoc(doc: DocKey): Promise<void> {
    const subscribers = this.#subscribers(doc);
    const known = subscribers.length > 0 || this.#docs.has(doc) || this.#store.maxVersion(doc) > 0;
    if (!known) return;

    const state = await readDoc(getDb(this.env), this.#requireProjectId(), doc);
    if (state === null) {
      this.#removeDoc(doc);
      return;
    }
    // Any log entry is superseded by the REST write, so the version moves past all of them.
    const current = Math.max(this.#store.maxVersion(doc), this.#docs.get(doc)?.room.version ?? 0);
    const version = current + 1;
    this.#store.clear(doc, version);
    if (subscribers.length > 0) {
      this.#docs.set(doc, {
        room: new RoomDocState<RoomState, AnyOp>({
          apply: applyAnyOp,
          state,
          version,
          dedupeWindow: DEDUPE_WINDOW,
        }),
        dirty: false,
        lastUserId: null,
      });
    } else {
      this.#docs.delete(doc);
    }
    this.#broadcast(subscribers, { type: "snapshot", doc, version, state });
  }

  /** The doc was deleted: tell its subscribers and forget it. */
  #removeDoc(doc: DocKey): void {
    for (const ws of this.#sockets()) {
      const attachment = readAttachment(ws);
      if (!attachment?.subscriptions.includes(doc)) continue;
      ws.serializeAttachment({
        ...attachment,
        subscriptions: attachment.subscriptions.filter((item) => item !== doc),
      });
      this.#send(ws, { type: "error", code: "DOC_DELETED", message: doc });
    }
    this.#docs.delete(doc);
    this.#store.forget(doc);
  }

  /** Writes a dirty doc to D1, then records the flushed version. */
  async #flushDoc(doc: DocKey, loaded: LoadedDoc): Promise<void> {
    const userId = loaded.lastUserId;
    if (userId === null) {
      throw new Error(`dirty doc ${doc} has no editor`);
    }
    const state = loaded.room.state;
    const version = loaded.room.version;
    let written: boolean;
    try {
      written = await writeDoc(
        getDb(this.env),
        this.#requireProjectId(),
        doc,
        state,
        userId,
        new Date(),
      );
    } catch (error) {
      await this.#scheduleFlush(FLUSH_RETRY_MS);
      throw error;
    }
    if (!written) {
      this.#removeDoc(doc);
      return;
    }
    this.#store.commitFlush(doc, version);
    loaded.dirty = false;
  }

  /** Drops a doc from memory once nobody subscribes to it, after writing it if needed. */
  async #releaseIfUnused(doc: DocKey, exclude?: WebSocket): Promise<void> {
    if (this.#subscribers(doc, exclude).length > 0) return;
    const loaded = this.#docs.get(doc);
    if (!loaded) return;
    if (loaded.dirty) await this.#flushDoc(doc, loaded);
    if (!loaded.dirty) this.#docs.delete(doc);
  }

  /** Writes every doc that has logged ops D1 does not hold. */
  async #flushPending(): Promise<void> {
    const docs = new Set<DocKey>(this.#store.pendingDocs());
    for (const [doc, loaded] of this.#docs) {
      if (loaded.dirty) docs.add(doc);
    }
    let failed = false;
    for (const doc of docs) {
      try {
        const loaded = await this.#load(doc);
        if (loaded?.dirty) await this.#flushDoc(doc, loaded);
        if (loaded && !loaded.dirty && this.#subscribers(doc).length === 0) this.#docs.delete(doc);
      } catch (error) {
        failed = true;
        logger.error(`[room] flush of ${doc} failed:`, error);
      }
    }
    if (failed) await this.#scheduleFlush(FLUSH_RETRY_MS);
  }

  async #scheduleFlush(delayMs: number): Promise<void> {
    await this.ctx.storage.setAlarm(Date.now() + delayMs);
    this.#alarmArmed = true;
  }

  // -------------------------------------------------------------------------------------------
  // Plumbing
  // -------------------------------------------------------------------------------------------

  /** Runs one handler after the previous one has finished. */
  #run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.#chain.then(() => task());
    this.#chain = result.catch(() => undefined);
    return result;
  }

  async #guard(label: string, task: () => Promise<void>): Promise<void> {
    try {
      await this.#run(task);
    } catch (error) {
      logger.error(`[room] ${label} failed:`, error);
    }
  }

  async #setProjectId(projectId: string): Promise<void> {
    if (this.#projectId === projectId) return;
    await this.ctx.storage.put("projectId", projectId);
    this.#projectId = projectId;
  }

  #requireProjectId(): string {
    if (this.#projectId === null) {
      throw new Error("room has no project yet");
    }
    return this.#projectId;
  }

  #sockets(): WebSocket[] {
    return this.ctx.getWebSockets();
  }

  #others(ws: WebSocket): WebSocket[] {
    return this.#sockets().filter((item) => item !== ws);
  }

  #subscribers(doc: DocKey, exclude?: WebSocket): WebSocket[] {
    return this.#sockets().filter(
      (ws) => ws !== exclude && (readAttachment(ws)?.subscriptions.includes(doc) ?? false),
    );
  }

  #send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The socket closed while the message was in flight. Its close handler does the cleanup.
    }
  }

  #broadcast(sockets: WebSocket[], message: ServerMessage): void {
    const text = JSON.stringify(message);
    for (const ws of sockets) {
      try {
        ws.send(text);
      } catch {
        // Closed socket: skipped, cleaned up by its close handler.
      }
    }
  }
}

function toPeer(header: RoomPeerHeader): Peer {
  return {
    clientId: crypto.randomUUID(),
    userId: header.userId,
    name: header.name,
    avatarUrl: header.avatarUrl,
    color: colorForUser(header.userId),
    role: header.role,
  };
}

function snapshotOf(doc: DocKey, loaded: LoadedDoc): ServerMessage {
  return { type: "snapshot", doc, version: loaded.room.version, state: loaded.room.state };
}

function safeClose(ws: WebSocket, code: number, reason: string): void {
  try {
    ws.close(code, reason);
  } catch {
    // Already closed.
  }
}
