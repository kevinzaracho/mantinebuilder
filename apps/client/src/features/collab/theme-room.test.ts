/**
 * The theme editor store bridged to the room, with the real store (see page-room.test.ts for
 * why the other editor is a raw connection).
 */

import { describe, it, expect, beforeEach } from "vite-plus/test";
import {
  applyThemeOp,
  type DocKey,
  type Peer,
  type ThemeDoc,
  type ThemeOp,
} from "@mantinebuilder/collab";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { createThemeAdapter } from "./theme-room";
import { DocBinding } from "./doc-binding";
import { RoomSession } from "./room-session";
import { useCollabStore } from "./collab-store";
import { FakeRoom, type FakeConnection } from "./testing/fake-room";
import { pump, type PumpClient } from "./testing/pump";

const KEY: DocKey = "theme:t1";
const quiet = () => undefined;

function freshRoom(): FakeRoom<ThemeDoc, ThemeOp> {
  return new FakeRoom<ThemeDoc, ThemeOp>({
    docKey: KEY,
    state: { json: { primaryColor: "indigo" } },
    apply: applyThemeOp,
  });
}

interface Client {
  session: RoomSession;
  binding: DocBinding<ThemeDoc, ThemeOp>;
  holder: { conn: FakeConnection | null };
  pump: PumpClient;
  deleted: { count: number };
}

function createClient(): Client {
  const holder: { conn: FakeConnection | null } = { conn: null };
  const session = new RoomSession({
    setInterval: () => null,
    clearInterval: quiet,
    setTimeout: () => null,
    clearTimeout: quiet,
    log: quiet,
  });
  session.attach({
    send: (text) => {
      holder.conn?.toServer.push(text);
    },
  });
  const deleted = { count: 0 };
  const binding = new DocBinding<ThemeDoc, ThemeOp>({
    docKey: KEY,
    session,
    adapter: createThemeAdapter({
      themeId: "t1",
      canEdit: () => session.self?.role !== "viewer",
      onDeleted: () => {
        deleted.count += 1;
      },
    }),
  });
  return { session, binding, holder, deleted, pump: { session, current: () => holder.conn } };
}

function open(
  room: FakeRoom<ThemeDoc, ThemeOp>,
  client: Client,
  userId: string,
  role: Peer["role"],
): void {
  client.holder.conn = room.connect(`${userId}-${Math.random()}`, userId, role);
  client.session.handleOpen();
}

function rawEditor(room: FakeRoom<ThemeDoc, ThemeOp>, userId: string) {
  const conn = room.connect(`raw-${userId}`, userId, "editor");
  conn.toServer.push(JSON.stringify({ type: "subscribe", doc: KEY }));
  room.processNext(conn.id);
  return {
    send(ops: ThemeOp[]) {
      const envelopes = ops.map((op) => ({ id: `${userId}-${Math.random()}`, op }));
      conn.toServer.push(JSON.stringify({ type: "ops", doc: KEY, ops: envelopes }));
      room.processNext(conn.id);
    },
  };
}

const store = () => useThemeEditorStore.getState();

describe("theme editor bridge (real store)", () => {
  beforeEach(() => {
    useCollabStore.getState().reset();
    store().clearCurrentTheme();
    store().setSyncMode("room");
    useThemeEditorStore.temporal.getState().clear();
  });

  it("loads the room's theme merged with the defaults, clean", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    expect(store().roomLoaded).toBe(false);

    pump(room, [a.pump]);
    expect(store().roomLoaded).toBe(true);
    expect(store().currentThemeId).toBe("t1");
    expect(store().themeData?.primaryColor).toBe("indigo");
    expect(Object.keys(store().themeData ?? {}).length).toBeGreaterThan(1);
    expect(store().isDirty).toBe(false);
  });

  it("sends a local change as ops and acknowledges them", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);

    store().updateThemeData({ primaryColor: "teal" });
    expect(store().isDirty).toBe(false);
    expect(a.binding.pendingCount).toBe(1);

    pump(room, [a.pump]);
    expect(a.binding.pendingCount).toBe(0);
    expect(room.room.state.json.primaryColor).toBe("teal");
  });

  it("applies a remote change and keeps the local undo history on its own changes", () => {
    const room = freshRoom();
    const a = createClient();
    a.binding.attach();
    open(room, a, "ana", "editor");
    pump(room, [a.pump]);

    store().updateThemeData({ primaryColor: "teal" });
    pump(room, [a.pump]);

    rawEditor(room, "beto").send([{ t: "theme.set", path: ["defaultRadius"], value: "xl" }]);
    pump(room, [a.pump]);
    expect(store().themeData?.defaultRadius).toBe("xl");
    expect(store().themeData?.primaryColor).toBe("teal");

    useThemeEditorStore.temporal.getState().undo();
    // Undo reverts the local colour only; the remote radius stays
    expect(store().themeData?.primaryColor).toBe("indigo");
    expect(store().themeData?.defaultRadius).toBe("xl");
    pump(room, [a.pump]);
    expect(room.room.state.json.primaryColor).toBe("indigo");
    expect(room.room.state.json.defaultRadius).toBe("xl");
  });

  it("reverts a viewer's change at once and sends nothing", () => {
    const room = freshRoom();
    const viewer = createClient();
    viewer.binding.attach();
    open(room, viewer, "vi", "viewer");
    pump(room, [viewer.pump]);

    store().updateThemeData({ primaryColor: "hotpink" });
    expect(store().themeData?.primaryColor).toBe("indigo");
    expect(viewer.binding.pendingCount).toBe(0);
    const version = room.room.version;
    pump(room, [viewer.pump]);
    expect(room.room.version).toBe(version);
  });
});
