import { describe, expect, it } from "vite-plus/test";
import type { Env } from "../env";
import { NOTIFY_ATTEMPTS, notifyRoom } from "./room-notify";

/** A room namespace whose first `failures` calls fail (thrown error, or a 500 answer). */
function fakeRooms(failures: number, failAsStatus = false) {
  const bodies: string[] = [];
  let remaining = failures;
  const namespace = {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (_url: string, init: { body: string }) => {
        bodies.push(init.body);
        if (remaining > 0) {
          remaining -= 1;
          if (failAsStatus) return new Response("boom", { status: 500 });
          throw new Error("room unavailable");
        }
        return new Response(null, { status: 204 });
      },
    }),
  };
  return { env: { ROOMS: namespace } as unknown as Env, bodies };
}

describe("notifyRoom", () => {
  it("retries a failed notification until one attempt succeeds", async () => {
    const { env, bodies } = fakeRooms(1);
    await notifyRoom(env, "proj-1", { kind: "members-changed" });
    expect(bodies).toHaveLength(2);
    expect(JSON.parse(bodies[1] ?? "{}")).toEqual({
      projectId: "proj-1",
      event: { kind: "members-changed" },
    });
  });

  it("treats an error answer from the room as a failed attempt", async () => {
    const { env, bodies } = fakeRooms(2, true);
    await notifyRoom(env, "proj-2", { kind: "doc-deleted", doc: "page:abc" });
    expect(bodies).toHaveLength(3);
  });

  it("gives up after the last attempt without throwing", async () => {
    const { env, bodies } = fakeRooms(NOTIFY_ATTEMPTS + 5);
    await expect(notifyRoom(env, "proj-3", { kind: "members-changed" })).resolves.toBeUndefined();
    expect(bodies).toHaveLength(NOTIFY_ATTEMPTS);
  });

  it("does nothing when the project has no room binding", async () => {
    await expect(
      notifyRoom({} as Env, "proj-4", { kind: "members-changed" }),
    ).resolves.toBeUndefined();
  });
});
