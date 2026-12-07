import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { ProjectRole } from "@shared/roles";
import { getDb } from "../../src/db/client";
import { page, pageHistory, pagePreview } from "../../src/db/schema";
import { readDoc } from "../../src/realtime/doc-store";
import { createHarness, type Harness } from "../helpers/harness";
import { actor, seedHistory, seedPage, seedPreview, seedProject, NODE_ID } from "./fixtures";

const CHILD_ID = "00000000-0000-4000-8000-000000000002";

/** Nodes saved while the editor still used Mantine 8 prop names. */
const LEGACY_NODES = [
  {
    id: NODE_ID,
    type: "Grid",
    props: { gutter: "lg", overflow: "hidden" },
    children: [{ id: CHILD_ID, type: "Collapse", props: { in: true } }],
  },
];

/** The same tree after the Mantine 9 migration. */
const MIGRATED_NODES = [
  {
    id: NODE_ID,
    type: "Grid",
    props: { gap: "lg", overflow: "hidden" },
    children: [{ id: CHILD_ID, type: "Collapse", props: { expanded: true } }],
  },
];

describe("legacy Mantine 8 page nodes", () => {
  let harness: Harness;
  let owner: Awaited<ReturnType<typeof actor>>;
  let projectId: string;
  let pageId: string;
  let historyId: string;
  let previewId: string;

  beforeAll(async () => {
    harness = await createHarness();
    owner = await actor(harness, "legacy");
    projectId = await seedProject(harness, [{ userId: owner.userId, role: ProjectRole.OWNER }]);

    pageId = await seedPage(harness, projectId, { name: "Legacy" });
    historyId = await seedHistory(harness, pageId, 1_000);
    previewId = await seedPreview(harness, { createdById: owner.userId, sourcePageId: pageId });

    const db = getDb(harness.env);
    await db.update(page).set({ nodesJson: LEGACY_NODES }).where(eq(page.id, pageId));
    await db
      .update(pageHistory)
      .set({ nodesJson: LEGACY_NODES })
      .where(eq(pageHistory.id, historyId));
    await db
      .update(pagePreview)
      .set({ nodesJson: LEGACY_NODES })
      .where(eq(pagePreview.id, previewId));
  });

  afterAll(async () => {
    await harness.close();
  });

  it("GET /api/pages/get returns the migrated tree", async () => {
    const response = await owner.client.get(`/api/pages/get?pageId=${pageId}`);
    const body = await owner.client.json<{ nodesJson: unknown }>(response);

    expect(response.status).toBe(200);
    expect(body.nodesJson).toEqual(MIGRATED_NODES);
  });

  it("GET /api/pages/history returns migrated entries", async () => {
    const response = await owner.client.get(`/api/pages/history?pageId=${pageId}`);
    const body = await owner.client.json<{ history: Array<{ nodesJson: unknown }> }>(response);

    expect(response.status).toBe(200);
    expect(body.history[0]?.nodesJson).toEqual(MIGRATED_NODES);
  });

  it("GET /api/preview/get returns the migrated tree", async () => {
    const response = await owner.client.get(`/api/preview/get?previewId=${previewId}`);
    const body = await owner.client.json<{ nodesJson: unknown }>(response);

    expect(response.status).toBe(200);
    expect(body.nodesJson).toEqual(MIGRATED_NODES);
  });

  it("the room loads a legacy page in the migrated form", async () => {
    const state = await readDoc(getDb(harness.env), projectId, `page:${pageId}`);

    expect(state).not.toBeNull();
    expect(state).toMatchObject({ nodes: MIGRATED_NODES });
  });

  it("leaves the stored row as it was saved", async () => {
    const row = await getDb(harness.env)
      .select({ nodesJson: page.nodesJson })
      .from(page)
      .where(eq(page.id, pageId))
      .get();

    expect(row?.nodesJson).toEqual(LEGACY_NODES);
  });
});
