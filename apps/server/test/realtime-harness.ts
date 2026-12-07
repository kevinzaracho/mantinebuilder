import { request as httpRequest } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseServerMessage } from "@mantinebuilder/collab";
import { createTestHarness, type TestHarness } from "wrangler";
import { getDb } from "../src/db/client";
import { createId } from "../src/db/ids";
import { page, project, projectUserMember, theme, user } from "../src/db/schema";
import type { Env } from "../src/env";
import { issueSession } from "../src/lib/sessions";
import { readMigrationStatements } from "./helpers/harness";

/*
 * Realtime integration harness. The real Worker runs in workerd through wrangler's
 * createTestHarness: the Durable Object, D1 and the routes are the production code. Tests
 * connect real WebSockets to `base` and call REST routes with `server.fetch`.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Request init as wrangler's test harness types it (its Request and Response differ from the global ones). */
type HarnessRequestInit = NonNullable<Parameters<TestHarness["fetch"]>[1]>;

export interface RealtimeServer {
  server: TestHarness;
  /** Origin of the running Worker, for example http://localhost:40123. */
  base: string;
  /** Bindings of the Worker, usable from the test process (D1, Durable Object namespace). */
  env: Env;
  /** Runs one REST request through the Worker. `cookie` is a `session=...` header value. */
  rest(
    method: string,
    path: string,
    options?: { cookie?: string; body?: unknown },
  ): Promise<Response>;
  close(): Promise<void>;
}

export async function startRealtimeServer(): Promise<RealtimeServer> {
  const server = createTestHarness({
    workers: [{ configPath: resolve(ROOT, "wrangler.jsonc") }],
  });
  const { url } = await server.listen();
  const env = (await server.getWorker().getEnv()) as unknown as Env;
  await env.DB.batch(readMigrationStatements().map((statement) => env.DB.prepare(statement)));

  return {
    server,
    base: url.origin,
    env,
    rest: async (method, path, options = {}) => {
      const headers: Record<string, string> = {};
      if (options.cookie) headers.cookie = options.cookie;
      const init: HarnessRequestInit = { method, headers };
      if (options.body !== undefined) {
        headers["content-type"] = "application/json";
        init.body = JSON.stringify(options.body);
      }
      // wrangler's Response type is a structural twin of the global one (it adds `cf`).
      return (await server.fetch(`${url.origin}${path}`, init)) as unknown as Response;
    },
    close: () => server.close(),
  };
}

// ---------------------------------------------------------------------------------------------
// Seeding (straight into D1 through the test process binding)
// ---------------------------------------------------------------------------------------------

export interface SeededUser {
  userId: string;
  username: string;
  /** Cookie header value holding a real session row. */
  cookie: string;
}

export async function seedUser(rt: RealtimeServer, label: string): Promise<SeededUser> {
  const db = getDb(rt.env);
  const userId = createId();
  const username = `${label}${userId.slice(-8)}`.slice(0, 30);
  await db.insert(user).values({
    id: userId,
    username,
    email: `${username}@mantinebuilder.test`,
    passwordHash: "not-used-in-these-tests",
    passwordAlgo: "pbkdf2c-hmac",
    passwordSalt: "AAAAAAAAAAAAAAAAAAAAAA",
    passwordIterations: 10_000,
  });
  const { token } = await issueSession(db, { userId, userAgent: "realtime-test" });
  return { userId, username, cookie: `session=${token}` };
}

export type MemberRole = "owner" | "editor" | "viewer";

export async function seedProject(
  rt: RealtimeServer,
  members: Array<{ userId: string; role: MemberRole }>,
  name = "Realtime project",
): Promise<string> {
  const db = getDb(rt.env);
  const projectId = createId();
  await db.insert(project).values({ id: projectId, name });
  for (const member of members) {
    await db.insert(projectUserMember).values({
      id: createId(),
      userId: member.userId,
      projectId,
      role: member.role,
    });
  }
  return projectId;
}

/** A page with one Text node. Node ids are UUIDs, as the wire schemas require. */
export async function seedPage(
  rt: RealtimeServer,
  projectId: string,
  text = "Hello",
): Promise<{ pageId: string; nodeId: string }> {
  const db = getDb(rt.env);
  const pageId = createId();
  const nodeId = crypto.randomUUID();
  await db.insert(page).values({
    id: pageId,
    name: "Home",
    projectId,
    nodesJson: [{ id: nodeId, type: "Text", props: { children: text } }],
  });
  return { pageId, nodeId };
}

export async function seedTheme(
  rt: RealtimeServer,
  projectId: string,
  json: Record<string, unknown> = { primaryColor: "teal" },
): Promise<string> {
  const db = getDb(rt.env);
  const themeId = createId();
  await db.insert(theme).values({ id: themeId, name: "Brand", projectId, json });
  return themeId;
}

// ---------------------------------------------------------------------------------------------
// WebSocket client
// ---------------------------------------------------------------------------------------------

/** Node's global WebSocket (undici) accepts a `headers` init; its types from the workers
 *  package do not. Only the surface these tests use is typed. */
interface NodeWebSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: "open", listener: () => void): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  addEventListener(type: "close", listener: (event: CloseInfo) => void): void;
  addEventListener(type: "error", listener: () => void): void;
}
type NodeWebSocketCtor = new (
  url: string,
  init?: { headers?: Record<string, string> },
) => NodeWebSocket;
const WebSocketClient = globalThis.WebSocket as unknown as NodeWebSocketCtor;

export interface CloseInfo {
  code: number;
  reason: string;
  wasClean: boolean;
}

/** Any server message as the client receives it (JSON parsed). */
export type Received = { type: string; [key: string]: unknown };

/** Frames that failed `parseServerMessage` from @mantinebuilder/collab, across every socket of a file. */
const wireViolations: string[] = [];

/** Call in afterAll: every frame the room sent must match the shared wire schemas. */
export function wireSchemaViolations(): string[] {
  return [...wireViolations];
}

/**
 * A connected room socket. Messages are queued in arrival order. `take` consumes the first
 * queued message that matches, and waits for one when none is queued yet.
 */
export class RoomSocket {
  readonly #inbox: Received[] = [];
  /** Re-checks for a matching message on every arrival. Each returns true once it settled. */
  readonly #waiters = new Set<() => boolean>();
  readonly #closed: Promise<CloseInfo>;
  #closeInfo: CloseInfo | null = null;
  readonly #socket: NodeWebSocket;

  private constructor(socket: NodeWebSocket) {
    this.#socket = socket;
    this.#closed = new Promise<CloseInfo>((resolveClose) => {
      socket.addEventListener("close", (event) => {
        this.#closeInfo = event;
        resolveClose(event);
        this.#wake();
      });
    });
    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      const message = JSON.parse(event.data) as Received;
      // The heartbeat answer is a plain frame from the auto-response, not a protocol message.
      if (message.type !== "pong") {
        const parsed = parseServerMessage(message);
        if (!parsed.ok) wireViolations.push(`${message.type}: ${parsed.error}`);
      }
      this.#inbox.push(message);
      this.#wake();
    });
  }

  /** Resolves when the socket is open, rejects when the handshake fails. */
  static open(url: string, cookie?: string): Promise<RoomSocket> {
    const headers: Record<string, string> = {};
    if (cookie) headers.cookie = cookie;
    const socket = new WebSocketClient(url, { headers });
    return new Promise<RoomSocket>((resolveOpen, rejectOpen) => {
      socket.addEventListener("open", () => resolveOpen(new RoomSocket(socket)));
      socket.addEventListener("error", () =>
        rejectOpen(new Error(`WebSocket handshake failed: ${url}`)),
      );
    });
  }

  send(message: unknown): void {
    this.#socket.send(typeof message === "string" ? message : JSON.stringify(message));
  }

  close(code = 1000, reason = "test done"): void {
    this.#socket.close(code, reason);
  }

  /** Waits for the close frame and returns its code (the server's close or ours). */
  closed(): Promise<CloseInfo> {
    return this.#closed;
  }

  get isClosed(): boolean {
    return this.#closeInfo !== null;
  }

  /** Waits for the next message of `type` (optionally matching `where`) and removes it. */
  async take<T extends Received = Received>(
    type: string,
    where: (message: Received) => boolean = () => true,
    timeoutMs = 5_000,
  ): Promise<T> {
    const found = await this.#await(() => this.#extract(type, where), timeoutMs, `${type} message`);
    return found as T;
  }

  /** Resolves with null when no matching message arrives within `timeoutMs`. */
  async maybeTake<T extends Received = Received>(
    type: string,
    where: (message: Received) => boolean = () => true,
    timeoutMs = 300,
  ): Promise<T | null> {
    try {
      return (await this.#await(() => this.#extract(type, where), timeoutMs, type)) as T;
    } catch {
      return null;
    }
  }

  /** Drops everything queued so far. */
  drain(): void {
    this.#inbox.length = 0;
  }

  #extract(type: string, where: (message: Received) => boolean): Received | undefined {
    const index = this.#inbox.findIndex((message) => message.type === type && where(message));
    if (index < 0) return undefined;
    const [message] = this.#inbox.splice(index, 1);
    return message;
  }

  #wake(): void {
    for (const settle of this.#waiters) settle();
  }

  /** Resolves with the first value `check` returns, or rejects after `timeoutMs`. */
  #await(check: () => Received | undefined, timeoutMs: number, label: string): Promise<Received> {
    return new Promise<Received>((resolveWait, rejectWait) => {
      const settle = (): boolean => {
        const found = check();
        if (found === undefined) return false;
        clearTimeout(timer);
        this.#waiters.delete(settle);
        resolveWait(found);
        return true;
      };
      const timer = setTimeout(() => {
        this.#waiters.delete(settle);
        const found = check();
        if (found === undefined) rejectWait(new Error(`timed out waiting for ${label}`));
        else resolveWait(found);
      }, timeoutMs);
      if (!settle()) this.#waiters.add(settle);
    });
  }
}

/** Waits until `check` returns a value, polling every 50 ms. Throws after `timeoutMs`. */
export async function eventually<T>(
  check: () => Promise<T | null | undefined>,
  timeoutMs = 5_000,
): Promise<T> {
  const started = Date.now();
  for (;;) {
    const value = await check();
    if (value !== null && value !== undefined) return value;
    if (Date.now() - started > timeoutMs) throw new Error("condition not met in time");
    await new Promise((done) => setTimeout(done, 50));
  }
}

/**
 * Sends a WebSocket upgrade without opening a socket, and reports the HTTP status the Worker
 * answered. Node's WebSocket hides the status of a refused handshake.
 */
export function upgradeStatus(
  base: string,
  path: string,
  headers: Record<string, string> = {},
): Promise<number> {
  const url = new URL(base);
  return new Promise<number>((resolveStatus, rejectStatus) => {
    const request = httpRequest(
      {
        host: url.hostname,
        port: url.port,
        path,
        method: "GET",
        headers: {
          connection: "Upgrade",
          upgrade: "websocket",
          "sec-websocket-version": "13",
          "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
          ...headers,
        },
      },
      (response) => {
        response.resume();
        resolveStatus(response.statusCode ?? 0);
      },
    );
    request.on("upgrade", (response, socket) => {
      socket.destroy();
      resolveStatus(response.statusCode ?? 101);
    });
    request.on("error", rejectStatus);
    request.end();
  });
}

export function roomUrl(base: string, projectId: string): string {
  return `${base.replace(/^http/, "ws")}/api/projects/${projectId}/room`;
}
