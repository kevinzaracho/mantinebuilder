import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { buildImportStatements, type Row, type TableName } from "../../scripts/postgres-export-lib";
import { getDb } from "../../src/db/client";
import {
  adminSession,
  adminUser,
  page,
  pagePreview,
  project,
  session,
  theme,
  user,
} from "../../src/db/schema";
import { sha256Base64Url } from "../../src/lib/crypto";
import { type Harness, createHarness } from "../helpers/harness";

const CREATED = new Date("2025-06-01T10:00:00.000Z");
const RAW_SESSION_TOKEN = "3f2c1d4e-aaaa-4bbb-8ccc-0123456789ab";
const RAW_ADMIN_TOKEN = "9e8d7c6b-dddd-4eee-8fff-0a1b2c3d4e5f";
const BCRYPT = "$2b$12$abcdefghijklmnopqrstuuUjDkqw1xR9wEhrE3lPRLU7x4T2HbQoS";

/** Rows shaped like Prisma/Postgres results (column names and Date objects). */
function postgresRows(): Partial<Record<TableName, Row[]>> {
  return {
    User: [
      {
        id: "cuser00000000000000000001",
        username: "kevin",
        email: "kevin@example.test",
        password: BCRYPT,
        avatarFilename: null,
        locale: "es",
        createdAt: CREATED,
        updatedAt: CREATED,
        deletedAt: null,
      },
    ],
    Session: [
      {
        id: "csess0000000000000000001",
        token: RAW_SESSION_TOKEN,
        userId: "cuser00000000000000000001",
        userAgent: "Mozilla/5.0",
        createdAt: CREATED,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      },
    ],
    EasySignIn: [
      {
        id: "ceasy0000000000000000001",
        emails: ["kevin@example.test", "o'hara@example.test"],
        token: "easy-token-1",
        ua: "Mozilla/5.0",
        createdAt: CREATED,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      },
    ],
    Project: [
      {
        id: "cproj00000000000000000001",
        name: "Landing",
        currentThemeId: "ctheme0000000000000000001",
        homePageId: "cpage00000000000000000001",
        createdAt: CREATED,
        updatedAt: CREATED,
        deletedAt: null,
      },
    ],
    ProjectUserMember: [
      {
        id: "cmemb00000000000000000001",
        userId: "cuser00000000000000000001",
        projectId: "cproj00000000000000000001",
        role: "owner",
        createdAt: CREATED,
        updatedAt: CREATED,
        deletedAt: null,
      },
    ],
    Theme: [
      {
        id: "ctheme0000000000000000001",
        name: "Default",
        projectId: "cproj00000000000000000001",
        json: { primaryColor: "violet" },
        createdAt: CREATED,
        updatedAt: CREATED,
        deletedAt: null,
      },
    ],
    Page: [
      {
        id: "cpage00000000000000000001",
        name: "Home",
        projectId: "cproj00000000000000000001",
        nodesJson: [
          { id: "00000000-0000-4000-8000-000000000001", type: "Box", props: { label: "it's" } },
        ],
        settings: { canvas: { backgroundColor: "#fff" } },
        createdAt: CREATED,
        updatedAt: CREATED,
        deletedAt: null,
      },
    ],
    PagePreview: [
      {
        id: "cprev00000000000000000001",
        nodesJson: [],
        settings: null,
        themeJson: null,
        pageName: "Home",
        sourcePageId: "cpage00000000000000000001",
        sourceProjectId: "cproj00000000000000000001",
        createdById: "cuser00000000000000000001",
        expiresAt: null,
        isPublic: false,
        viewCount: 4,
        createdAt: CREATED,
      },
    ],
    AdminUser: [
      {
        id: "cadmin0000000000000000001",
        username: "root",
        email: "root@example.test",
        password: BCRYPT,
        emailVerified: true,
        createdAt: CREATED,
        updatedAt: CREATED,
      },
    ],
    AdminSession: [
      {
        id: "cadsess000000000000000001",
        token: RAW_ADMIN_TOKEN,
        adminUserId: "cadmin0000000000000000001",
        userAgent: null,
        createdAt: CREATED,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      },
    ],
  };
}

describe("Postgres export into D1", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
    for (const statement of buildImportStatements(postgresRows())) {
      await harness.env.DB.exec(statement);
    }
  });

  afterAll(async () => {
    await harness.close();
  });

  it("imports every row so the D1 schema accepts the generated column names", async () => {
    const db = getDb(harness.env);

    expect(await db.select().from(user)).toHaveLength(1);
    expect(await db.select().from(project)).toHaveLength(1);
    expect(await db.select().from(page)).toHaveLength(1);
    expect(await db.select().from(theme)).toHaveLength(1);
    expect(await db.select().from(pagePreview)).toHaveLength(1);
    expect(await db.select().from(adminUser)).toHaveLength(1);
  });

  it("marks imported passwords as bcrypt-legacy and keeps the hash", async () => {
    const row = await getDb(harness.env)
      .select({
        passwordAlgo: user.passwordAlgo,
        passwordHash: user.passwordHash,
        passwordSalt: user.passwordSalt,
        locale: user.locale,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(eq(user.email, "kevin@example.test"))
      .get();

    expect(row).toMatchObject({
      passwordAlgo: "bcrypt-legacy",
      passwordHash: BCRYPT,
      passwordSalt: null,
      locale: "es",
    });
    expect(row?.createdAt.getTime()).toBe(CREATED.getTime());
  });

  it("stores session tokens as the same SHA-256 the server computes for cookies", async () => {
    const [row] = await getDb(harness.env).select({ tokenHash: session.tokenHash }).from(session);

    expect(row?.tokenHash).toBe(await sha256Base64Url(RAW_SESSION_TOKEN));
    expect(row?.tokenHash).not.toContain(RAW_SESSION_TOKEN);
    const [admin] = await getDb(harness.env)
      .select({ tokenHash: adminSession.tokenHash })
      .from(adminSession);
    expect(admin?.tokenHash).toBe(await sha256Base64Url(RAW_ADMIN_TOKEN));
  });

  it("applies the project theme and home page links after their rows exist", async () => {
    const row = await getDb(harness.env)
      .select({ currentThemeId: project.currentThemeId, homePageId: project.homePageId })
      .from(project)
      .where(eq(project.id, "cproj00000000000000000001"))
      .get();

    expect(row).toEqual({
      currentThemeId: "ctheme0000000000000000001",
      homePageId: "cpage00000000000000000001",
    });
  });

  it("serialises JSON and converts booleans and string arrays", async () => {
    const db = getDb(harness.env);
    const themeRow = await db.select({ json: theme.json }).from(theme).get();
    const previewRow = await db
      .select({ isPublic: pagePreview.isPublic, viewCount: pagePreview.viewCount })
      .from(pagePreview)
      .get();
    const easy = await harness.env.DB.prepare('SELECT "emails" FROM "EasySignIn"').first<{
      emails: string;
    }>();

    expect(themeRow?.json).toEqual({ primaryColor: "violet" });
    expect(previewRow).toEqual({ isPublic: false, viewCount: 4 });
    expect(JSON.parse(easy?.emails ?? "null")).toEqual([
      "kevin@example.test",
      "o'hara@example.test",
    ]);
  });
});
