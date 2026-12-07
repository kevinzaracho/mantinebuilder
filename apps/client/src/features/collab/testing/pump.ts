import type { AnyOp } from "@mantinebuilder/collab";
import type { FakeConnection, FakeRoom } from "./fake-room";

/** A client as the tests drive it: its session and the connection it currently has. */
export interface PumpClient {
  readonly session: { handleMessage(data: unknown): void };
  readonly current: () => FakeConnection | null;
}

/** Delivers every queued frame, in order per connection, until nothing is in flight. */
export function pump<D, O extends AnyOp>(
  room: FakeRoom<D, O>,
  clients: readonly PumpClient[],
): void {
  let progress = true;
  while (progress) {
    progress = false;
    for (const client of clients) {
      const conn = client.current();
      if (!conn) continue;
      if (conn.toServer.length > 0) {
        room.processNext(conn.id);
        progress = true;
      }
      const frame = conn.toClient.shift();
      if (frame !== undefined) {
        client.session.handleMessage(frame);
        progress = true;
      }
    }
  }
}
