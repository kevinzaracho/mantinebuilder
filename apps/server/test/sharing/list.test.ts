import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { user } from "../../src/db/schema";
import { clientFor, seedProject, seedUser } from "../projects/fixtures";
import { type Harness, createHarness } from "../helpers/harness";
import { seedCast } from "./helpers";

interface ListItem {
  id: string;
  name: string;
  yourRole: string;
  role: string;
  updatedAt: string;
  currentTheme: null;
  memberCount: number;
  members: Array<{ userId: string; username: string; avatarUrl: string | null }>;
}

describe("GET /api/projects/list sharing fields", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("adds role, memberCount and members, keeps yourRole, and shows avatars with owner first", async () => {
    const ownerId = await seedUser(harness, "listOwner", { avatarFilename: "owner-avatar.png" });
    const viewerId = await seedUser(harness, "listViewer");
    const projectId = await seedProject(harness, "Cards", [
      { userId: viewerId, role: "viewer" },
      { userId: ownerId, role: "owner" },
    ]);
    const viewer = await clientFor(harness, viewerId);

    const list = await viewer.json<ListItem[]>(await viewer.get("/api/projects/list"));
    const card = list.find((item) => item.id === projectId);

    expect(card).toMatchObject({
      id: projectId,
      name: "Cards",
      yourRole: "viewer",
      role: "viewer",
      memberCount: 2,
    });
    expect(card?.members).toEqual([
      { userId: ownerId, username: "listOwner", avatarUrl: "/api/files/avatars/owner-avatar.png" },
      { userId: viewerId, username: "listViewer", avatarUrl: null },
    ]);
  });

  it("previews at most five members but counts all of them", async () => {
    const ownerId = await seedUser(harness, "bigOwner");
    const memberIds: string[] = [];
    for (let index = 0; index < 6; index += 1) {
      memberIds.push(await seedUser(harness, `bigMember${index}`));
    }
    const projectId = await seedProject(harness, "Big", [
      ...memberIds.map((userId) => ({ userId, role: "editor" as const })),
      { userId: ownerId, role: "owner" },
    ]);
    const owner = await clientFor(harness, ownerId);

    const card = (await owner.json<ListItem[]>(await owner.get("/api/projects/list"))).find(
      (item) => item.id === projectId,
    );

    expect(card?.memberCount).toBe(7);
    expect(card?.members).toHaveLength(5);
    expect(card?.members[0]?.userId).toBe(ownerId);
  });

  it("does not count members who left or whose accounts were deleted", async () => {
    const cast = await seedCast(harness, "listGone");
    await cast.owner.delete(`/api/projects/${cast.projectId}/members/${cast.viewerId}`);
    await getDb(harness.env)
      .update(user)
      .set({ deletedAt: new Date() })
      .where(eq(user.id, cast.editorId));

    const card = (
      await cast.owner.json<ListItem[]>(await cast.owner.get("/api/projects/list"))
    ).find((item) => item.id === cast.projectId);

    expect(card?.memberCount).toBe(1);
    expect(card?.members.map((member) => member.userId)).toEqual([cast.ownerId]);
  });

  it("omits projects the caller left and projects that were deleted", async () => {
    const cast = await seedCast(harness, "listLeft");
    await cast.viewer.delete(`/api/projects/${cast.projectId}/members/${cast.viewerId}`);

    const viewerList = await cast.viewer.json<ListItem[]>(
      await cast.viewer.get("/api/projects/list"),
    );
    expect(viewerList.map((item) => item.id)).not.toContain(cast.projectId);

    await cast.owner.delete("/api/projects/delete", { projectId: cast.projectId });
    const ownerList = await cast.owner.json<ListItem[]>(await cast.owner.get("/api/projects/list"));
    expect(ownerList.map((item) => item.id)).not.toContain(cast.projectId);
  });

  it("returns an empty list, with no member fields to read, for a user with no projects", async () => {
    const lonelyId = await seedUser(harness, "listLonely");
    const lonely = await clientFor(harness, lonelyId);

    expect(await lonely.json(await lonely.get("/api/projects/list"))).toEqual([]);
  });
});
