/*
 * End-to-end check of the project room, driven the way the browser editor drives it. Setup uses the
 * real REST flows (sign-up with the dev PIN, invitation links, project, theme, page). Editing runs
 * over real WebSockets with the real DocSync from @mantinebuilder/collab. No browser.
 * Needs the Worker on http://127.0.0.1:8793 (wrangler dev, see docs/v5/README.md).
 * Run: pnpm exec tsx apps/client/scripts/collab-e2e.mts   (exit code 0 only when every check passes)
 */
import { randomBytes, randomUUID } from "node:crypto";
import {
  DocSync,
  applyPageOp,
  diffPageDoc,
  jsonEqual,
  normalizePageDoc,
  parseServerMessage,
} from "@mantinebuilder/collab";
import type {
  ClientMessage,
  OpEnvelope,
  PageDoc,
  PageNode,
  PageOp,
  PresenceState,
  ServerMessage,
} from "@mantinebuilder/collab";
import { derivePasswordKey, generateSalt } from "../../../packages/shared/src/auth/kdf";

const BASE = process.env.E2E_BASE ?? "http://127.0.0.1:8793";
const SEED = Number(process.env.E2E_SEED ?? 20261028);
const EDITS = 60;
const PASSWORD = "Secreto!1";
/** Fresh per run: the dev sign-up limit is per client address. */
const RUN_IP = `10.${Array.from(randomBytes(3)).join(".")}`;

type Account = { label: string; email: string; cookie: string };
type RoomRef = { projectId: string; pageId: string };
type Snapshot = { version: number; state: PageDoc };

const results: Array<{ name: string; ok: boolean }> = [];
const wireViolations: string[] = [];
const sockets: Collab[] = [];
const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const sameIds = (a: string[], b: string[]): boolean =>
  JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const opsIn = (log: ServerMessage[]): OpEnvelope<PageOp>[] =>
  log.flatMap((m) => (m.type === "ops" ? (m.ops as OpEnvelope<PageOp>[]) : []));
const check = (name: string, ok: boolean, detail = ""): void => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  [${detail}]` : ""}`);
};

async function waitFor(ready: () => boolean, label: string, timeoutMs = 10_000): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (!ready()) {
    if (Date.now() > until) throw new Error(`timed out waiting for ${label}`);
    await sleep(10);
  }
}

/** Seeded PRNG (LCG): one seed, one sequence of edits. */
function prng(seed: number): () => number {
  let state = seed >>> 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// ---- Setup through the real REST flows ------------------------------------------------------

async function api<T = unknown>(
  method: string,
  path: string,
  opts: { cookie?: string; body?: unknown } = {},
) {
  const headers: Record<string, string> = { "cf-connecting-ip": RUN_IP };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  const body = opts.body === undefined ? undefined : JSON.stringify(opts.body);
  const res = await fetch(`${BASE}${path}`, { method, headers, body });
  return {
    status: res.status,
    body: (await res.json().catch(() => null)) as T,
    headers: res.headers,
  };
}

/** Texts in the dev mailbox for one address, newest first. */
async function mailTexts(to: string): Promise<string[]> {
  const mails = await api<Array<{ text: string }>>(
    "GET",
    `/api/dev/emails?to=${encodeURIComponent(to)}`,
  );
  return (mails.body ?? []).map((mail) => mail.text);
}

/** Sign-up as the browser does it: derived password key, then the PIN from the mailbox. */
async function signUp(label: string): Promise<Account> {
  const username = `u${randomBytes(6).toString("hex")}`;
  const email = `${username}@mantinebuilder.test`;
  const passwordSalt = generateSalt();
  const passwordKey = await derivePasswordKey(PASSWORD, passwordSalt, 10_000);
  const body = { username, email, passwordKey, passwordSalt, passwordIterations: 10_000 };
  const created = await api("POST", "/api/auth/sign-up", { body });
  const pin = (await mailTexts(email)).map((text) => /\b(\d{6})\b/.exec(text)?.[1]).find(Boolean);
  const confirmed = await api(
    "POST",
    `/api/auth/sign-up/confirm?email=${encodeURIComponent(email)}&code=${pin}`,
  );
  const session = confirmed.headers.getSetCookie().find((value) => value.startsWith("session="));
  if (created.status !== 201 || confirmed.status !== 200 || !session) {
    throw new Error(`sign-up of ${label} failed: ${created.status}/${confirmed.status}`);
  }
  return { label, email, cookie: session.split(";")[0] ?? "" };
}

/** The owner invites the address; the invitee accepts the link from the invitation mail. */
async function joinProject(
  owner: Account,
  room: RoomRef,
  invitee: Account,
  role: "editor" | "viewer",
) {
  const path = `/api/projects/${room.projectId}/invitations`;
  const sent = await api<{ invited: unknown[] }>("POST", path, {
    cookie: owner.cookie,
    body: { emails: [invitee.email], role },
  });
  const link = (await mailTexts(invitee.email))
    .map((text) => /\/invite\/([A-Za-z0-9_-]+)/.exec(text)?.[1])
    .find(Boolean);
  const accepted = await api<{ role: string }>("POST", `/api/invitations/${link}/accept`, {
    cookie: invitee.cookie,
  });
  if (sent.status !== 200 || accepted.status !== 200 || accepted.body?.role !== role) {
    throw new Error(`invitation of ${invitee.label} failed: ${sent.status}/${accepted.status}`);
  }
}

// ---- Random edits on a copy of the doc ------------------------------------------------------

const NODE_TYPES = ["Text", "Stack", "Button"];
const PROP_KEYS = ["children", "color", "size"];

/** Every node with the array that holds it. Those arrays belong to the doc copy being edited. */
function slotsOf(
  nodes: PageNode[],
  out: Array<{ list: PageNode[]; index: number; node: PageNode }> = [],
) {
  nodes.forEach((node, index) => {
    out.push({ list: nodes, index, node });
    if (node.children) slotsOf(node.children, out);
  });
  return out;
}

/** One random edit on `doc`: add a node, change props, move, delete, or change the canvas. */
function randomEdit(doc: PageDoc, rnd: () => number, tag: string): PageDoc {
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(rnd() * items.length)] as T;
  const all = slotsOf(doc.nodes);
  const roll = rnd();
  const label = `${tag}-${Math.floor(rnd() * 1e6).toString(36)}`;
  // The list to insert into: the root, or the children of a random node not in `banned`.
  const listFor = (banned: Set<string>): PageNode[] => {
    const hosts = slotsOf(doc.nodes).filter((slot) => !banned.has(slot.node.id));
    const host = hosts.length === 0 || rnd() < 0.4 ? null : pick(hosts).node;
    if (!host) return doc.nodes;
    host.children ??= [];
    return host.children;
  };
  const insertAt = (list: PageNode[], node: PageNode) =>
    list.splice(Math.floor(rnd() * (list.length + 1)), 0, node);
  if (all.length === 0 || (roll < 0.4 && all.length < 40)) {
    insertAt(listFor(new Set()), {
      id: randomUUID(),
      type: pick(NODE_TYPES),
      props: { children: label },
    });
  } else if (roll < 0.6) {
    const { node } = pick(all);
    node.props = { ...node.props, [pick(PROP_KEYS)]: label };
  } else if (roll < 0.8) {
    const hit = pick(all);
    hit.list.splice(hit.index, 1);
    insertAt(listFor(new Set(slotsOf([hit.node]).map((slot) => slot.node.id))), hit.node);
  } else if (roll < 0.9) {
    const hit = pick(all);
    hit.list.splice(hit.index, 1);
  } else {
    doc.settings = {
      canvas: {
        backgroundColor: `#${Math.floor(rnd() * 0xffffff)
          .toString(16)
          .padStart(6, "0")}`,
      },
    };
  }
  return doc;
}

const presenceAt = (pageId: string, nodeId: string, x: number): PresenceState => ({
  location: { kind: "page", id: pageId },
  cursor: { x, y: 120 },
  selection: [nodeId],
  activity: "editing",
});

// ---- One WebSocket client: the real DocSync for the page, plus what the room sent it -------

class Collab {
  readonly sync = new DocSync<PageDoc, PageOp>({ apply: applyPageOp });
  readonly log: ServerMessage[] = [];
  readonly rejects: Array<{ reason: string; ids: string[] }> = [];
  readonly errors: string[] = [];
  readonly doc: `page:${string}`;
  clientId = "";
  role = "";
  snapshots = 0;
  sent = 0;
  acked = 0;
  resent = 0;
  resyncs = 0;
  broadcastOps = 0;
  private socket: WebSocket | null = null;
  private resyncing = false;

  constructor(
    readonly label: string,
    private readonly account: Account,
    private readonly room: RoomRef,
    private readonly rnd: () => number,
  ) {
    this.doc = `page:${room.pageId}`;
    sockets.push(this);
  }

  /** Opens with the session cookie (Node 24's WebSocket accepts headers) and waits for welcome. */
  async open(): Promise<void> {
    this.clientId = "";
    type HeaderSocket = new (url: string, init: { headers: Record<string, string> }) => WebSocket;
    const url = `${BASE.replace(/^http/, "ws")}/api/projects/${this.room.projectId}/room`;
    const socket = new (WebSocket as unknown as HeaderSocket)(url, {
      headers: { cookie: this.account.cookie },
    });
    this.socket = socket;
    socket.addEventListener("message", (event) => {
      if (this.socket === socket) this.receive(String(event.data));
    });
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener("open", () => resolve());
      socket.addEventListener("error", () => reject(new Error(`${this.label}: handshake failed`)));
    });
    await waitFor(() => this.clientId !== "", `${this.label} welcome`, 5_000);
  }

  /** Drops the socket. Frames still arriving on it are ignored from now on. */
  close(): void {
    const socket = this.socket;
    this.socket = null;
    socket?.close(1000, "done");
  }

  send(message: ClientMessage): void {
    if (!this.socket) throw new Error(`${this.label}: not connected`);
    this.socket.send(JSON.stringify(message));
  }

  async subscribe(): Promise<void> {
    const before = this.snapshots;
    this.send({ type: "subscribe", doc: this.doc });
    await waitFor(() => this.snapshots > before, `${this.label} snapshot`, 5_000);
  }

  /** Resends the pending ops after a reconnect. The room answers the ones it applied with "duplicate". */
  resend(): void {
    const pending = this.sync.unsentAfterReconnect();
    if (pending.length === 0) return;
    this.resent += pending.length;
    this.send({ type: "ops", doc: this.doc, ops: pending });
  }

  /** `count` edits that each change the doc, each sent as one batch. Paced edits yield in between. */
  async editN(count: number, paced: boolean): Promise<OpEnvelope<PageOp>[]> {
    const envelopes: OpEnvelope<PageOp>[] = [];
    for (let made = 0; made < count;) {
      const before = this.sync.displayed;
      const after = normalizePageDoc(randomEdit(structuredClone(before), this.rnd, this.label));
      const ops = diffPageDoc(before, after);
      if (ops.length > 0) {
        const batch = this.sync.local(ops);
        envelopes.push(...batch);
        this.sent += batch.length;
        this.send({ type: "ops", doc: this.doc, ops: batch });
        made += 1;
      }
      if (paced) await sleep(Math.floor(this.rnd() * 25));
    }
    return envelopes;
  }

  presenceFrom(clientId: string) {
    return this.log.flatMap((m) =>
      m.type === "presence" && m.clientId === clientId ? [m.state] : [],
    );
  }

  /** The last snapshot of this doc received, normalized. */
  latest(): Snapshot | null {
    const found = this.log.filter((m) => m.type === "snapshot" && m.doc === this.doc).at(-1);
    if (found?.type !== "snapshot") return null;
    return { version: found.version, state: normalizePageDoc(found.state as PageDoc) };
  }

  private receive(raw: string): void {
    const parsed = parseServerMessage(safeJson(raw));
    if (!parsed.ok) {
      wireViolations.push(`${this.label}: ${parsed.error}`);
      return;
    }
    const msg = parsed.value;
    this.log.push(msg);
    if (msg.type === "welcome") {
      this.clientId = msg.self.clientId;
      this.role = msg.self.role;
    } else if (msg.type === "snapshot" && msg.doc === this.doc) {
      this.snapshots += 1;
      this.sync.loadSnapshot(normalizePageDoc(msg.state as PageDoc), msg.version);
      if (this.resyncing) {
        this.resyncing = false;
        this.resend();
      }
    } else if (msg.type === "ops" && msg.doc === this.doc) {
      const batch = {
        fromVersion: msg.fromVersion,
        clientId: msg.clientId,
        ops: msg.ops as OpEnvelope<PageOp>[],
      };
      if (this.sync.receiveOps(batch, this.clientId).needsResync) {
        this.resyncs += 1;
        this.resyncing = true;
        this.send({ type: "sync", doc: this.doc });
      } else {
        this.broadcastOps += msg.ops.length;
        if (msg.clientId === this.clientId) this.acked += msg.ops.length;
      }
    } else if (msg.type === "reject") {
      this.rejects.push({ reason: msg.reason, ids: msg.ids });
      if (msg.doc === this.doc) this.sync.reject(msg.ids);
    } else if (msg.type === "error") {
      this.errors.push(`${msg.code}: ${msg.message}`);
    }
  }
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw; // not an object, so parseServerMessage reports it as a violation
  }
}

// ---- Checks ---------------------------------------------------------------------------------

/** A third socket (any member may subscribe) reads the room's current doc, then leaves. */
async function freshRoom(reader: Account, room: RoomRef): Promise<Snapshot> {
  const probe = new Collab("reader", reader, room, prng(0));
  await probe.open();
  await probe.subscribe();
  probe.close();
  const snapshot = probe.latest();
  if (!snapshot) throw new Error("reader got no snapshot");
  return snapshot;
}

async function settle(...clients: Collab[]): Promise<void> {
  await waitFor(
    () => clients.every((c) => c.sync.pending.length === 0),
    "acknowledgements",
    15_000,
  );
}

/** Every client (A first) and a fresh read of the room hold the same doc and version. */
async function converged(
  label: string,
  reader: Account,
  room: RoomRef,
  clients: Collab[],
): Promise<Snapshot> {
  const snap = await freshRoom(reader, room);
  const sameDoc = clients.every((c) => jsonEqual(c.sync.confirmed, snap.state));
  check(
    `${label}: A, B and the room hold the same doc`,
    sameDoc,
    `${snap.state.nodes.length} root nodes`,
  );
  const sameVersion =
    clients.every((c) => c.sync.version === snap.version) &&
    clients[0]?.broadcastOps === snap.version;
  check(
    `${label}: versions match the room (${snap.version}), each accepted op broadcast once`,
    sameVersion,
  );
  return snap;
}

async function main(): Promise<void> {
  console.log(`collab e2e against ${BASE}, seed ${SEED}`);
  const owner = await signUp("A");
  const editor = await signUp("B");
  const viewer = await signUp("C");
  const project = await api<{ id: string }>("POST", "/api/projects/new", {
    cookie: owner.cookie,
    body: { name: `collab e2e ${new Date().toISOString()}` },
  });
  const projectId = project.body?.id ?? "";
  const theme = await api("POST", "/api/projects/themes/new", {
    cookie: owner.cookie,
    body: { projectId, name: "Brand", json: { primaryColor: "teal" }, setAsCurrentTheme: true },
  });
  const nodes: PageNode[] = [
    { id: randomUUID(), type: "Text", props: { children: "Hello" } },
    {
      id: randomUUID(),
      type: "Stack",
      props: { gap: 8 },
      children: [{ id: randomUUID(), type: "Text", props: { children: "Inside" } }],
    },
    { id: randomUUID(), type: "Button", props: { label: "Go" } },
  ];
  const page = await api<{ id: string }>("POST", "/api/pages/new", {
    cookie: owner.cookie,
    body: { projectId, name: "Home", nodesJson: nodes },
  });
  if (project.status !== 201 || theme.status !== 201 || page.status !== 201) {
    throw new Error(`setup answered ${project.status}, ${theme.status}, ${page.status}`);
  }
  const room: RoomRef = { projectId, pageId: page.body.id };
  await joinProject(owner, room, editor, "editor");
  await joinProject(owner, room, viewer, "viewer");
  const nodeId = nodes[0]?.id ?? "";

  const A = new Collab("A", owner, room, prng(SEED));
  const B = new Collab("B", editor, room, prng(SEED + 1));
  const C = new Collab("C", viewer, room, prng(SEED + 2));
  await A.open();
  await B.open();
  await C.open();
  check(
    "membership: welcome roles are owner, editor (B), viewer (C), as invited",
    A.role === "owner" && B.role === "editor" && C.role === "viewer",
    `${A.role}, ${B.role}, ${C.role}`,
  );
  await A.subscribe();
  await B.subscribe();
  check(
    "subscribe: A and B get the snapshot at version 0",
    A.sync.version === 0 && B.sync.version === 0,
  );

  // Presence reaches the others and is never echoed; a burst inside 30 ms is relayed once.
  A.send({ type: "presence", state: presenceAt(room.pageId, nodeId, 0.5) });
  await waitFor(() => B.presenceFrom(A.clientId).length > 0, "presence at B");
  const cursor = B.presenceFrom(A.clientId)[0]?.cursor;
  check(
    "presence: B gets A's cursor under A's clientId, A gets no echo",
    jsonEqual(cursor, { x: 0.5, y: 120 }) && A.presenceFrom(A.clientId).length === 0,
  );
  await sleep(60);
  const beforeBurst = B.presenceFrom(A.clientId).length;
  for (const x of [0.1, 0.2, 0.3])
    A.send({ type: "presence", state: presenceAt(room.pageId, nodeId, x) });
  await sleep(150);
  const burst = B.presenceFrom(A.clientId).slice(beforeBurst);
  check(
    "presence throttle: a burst inside 30 ms is relayed once",
    burst.length === 1 && burst[0]?.cursor?.x === 0.1,
    `relayed ${burst.length}`,
  );

  // Viewer: ops are refused read-only, the room does not move, nothing is broadcast.
  await C.subscribe();
  const beforeViewer = await freshRoom(viewer, room);
  const attempted = await C.editN(1, false);
  await waitFor(() => C.rejects.length > 0, "reject for the viewer");
  const afterViewer = await freshRoom(viewer, room);
  const readOnly = C.rejects.find((reject) => reject.reason === "read-only");
  check(
    "viewer: ops rejected read-only, room unchanged, nothing broadcast",
    readOnly !== undefined &&
      sameIds(
        readOnly.ids,
        attempted.map((e) => e.id),
      ) &&
      C.sync.pending.length === 0 &&
      afterViewer.version === beforeViewer.version &&
      jsonEqual(afterViewer.state, beforeViewer.state) &&
      !A.log.some((m) => m.type === "ops" && m.clientId === C.clientId),
  );
  C.close();

  // Concurrent edits from A and B, without waiting for acknowledgements in between.
  await Promise.all([A.editN(EDITS, true), B.editN(EDITS, true)]);
  await settle(A, B);
  await converged("after concurrent edits", viewer, room, [A, B]);

  // Reconnect: B's three edits reach the room, then its socket drops before any acknowledgement.
  const dropped = (await B.editN(3, false)).map((e) => e.id);
  const oldB = B.clientId;
  B.close();
  await A.editN(20, true);
  await settle(A);
  await B.open();
  await B.subscribe();
  B.resend();
  await waitFor(() => B.sync.pending.length === 0, "resent ops answered", 5_000);
  const duplicates = B.rejects.filter((r) => r.reason === "duplicate").flatMap((r) => r.ids);
  const appliedOnce = opsIn(A.log).filter((op) => dropped.includes(op.id)).length;
  check(
    "reconnect: resent ops answered as duplicates and applied exactly once",
    sameIds(duplicates, dropped) && appliedOnce === dropped.length,
    `duplicates ${duplicates.length}, applied ${appliedOnce}`,
  );
  await waitFor(
    () => A.log.some((m) => m.type === "peer.join" && m.peer.clientId === B.clientId),
    "B's rejoin at A",
  );
  check(
    "reconnect: A saw B leave and rejoin under a new clientId",
    A.log.some((m) => m.type === "peer.leave" && m.clientId === oldB) && B.clientId !== oldB,
  );
  await Promise.all([A.editN(15, true), B.editN(15, true)]);
  await settle(A, B);
  const quietAt = Date.now();
  const final = await converged("after reconnect", viewer, room, [A, B]);
  const sent = A.sent + B.sent;
  const acked = A.acked + B.acked;
  check(
    "ops: every sent op acknowledged, or answered as duplicate",
    sent === acked + duplicates.length,
    `sent ${sent}, acknowledged ${acked}, duplicates ${duplicates.length}`,
  );

  // Persistence: the room flushes to D1 about 2 s after the last op.
  await sleep(Math.max(0, quietAt + 3_000 - Date.now()));
  const stored = await api<{ nodesJson: PageNode[]; settings?: PageDoc["settings"] }>(
    "GET",
    `/api/pages/get?pageId=${room.pageId}`,
    { cookie: owner.cookie },
  );
  const live = await freshRoom(viewer, room);
  const persisted = normalizePageDoc({
    nodes: stored.body?.nodesJson ?? [],
    settings: stored.body?.settings ?? undefined,
  });
  check(
    "persistence: D1 holds the room's doc 3 s after the last op",
    stored.status === 200 && jsonEqual(persisted, live.state) && live.version === final.version,
    `version ${live.version}`,
  );

  const all = [A, B, C];
  const errors = all.flatMap((c) => c.errors);
  const resyncs = all.reduce((sum, c) => sum + c.resyncs, 0);
  check(
    "wire: every server frame matches parseServerMessage",
    wireViolations.length === 0,
    `${wireViolations.length} violations`,
  );
  check(
    "no protocol errors, no resync on live edits",
    errors.length === 0 && resyncs === 0,
    `errors ${errors.length}, resyncs ${resyncs}`,
  );
  const rejectCounts: Record<string, number> = {};
  for (const client of all) {
    for (const reject of client.rejects) {
      rejectCounts[reject.reason] = (rejectCounts[reject.reason] ?? 0) + reject.ids.length;
    }
  }
  console.log(
    `totals: ops sent ${sent}, acknowledged ${acked}, rejects ${JSON.stringify(rejectCounts)}, ` +
      `resyncs ${resyncs}, resent ${A.resent + B.resent}, final version ${live.version}`,
  );
}

main()
  .catch((error: unknown) => {
    results.push({ name: "run", ok: false });
    console.log(`FAIL  run aborted: ${error instanceof Error ? error.message : String(error)}`);
  })
  .finally(() => {
    for (const client of sockets) client.close();
    const failed = results.filter((result) => !result.ok).length;
    console.log(`${results.length - failed}/${results.length} checks passed`);
    process.exitCode = failed === 0 ? 0 : 1;
  });
