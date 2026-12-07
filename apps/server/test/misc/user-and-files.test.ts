import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { TestClient } from "../helpers/client";
import { type Harness, createHarness } from "../helpers/harness";
import { avatarForm, jpegBytes, pngBytes, signedInUser, webpBytes } from "./fixtures";
import { getDb } from "../../src/db/client";
import { user } from "../../src/db/schema";
import { eq } from "drizzle-orm";

describe("legal documents", () => {
  let harness: Harness;
  let client: TestClient;

  beforeAll(async () => {
    harness = await createHarness();
    client = new TestClient(harness);
  });

  afterAll(async () => {
    await harness.close();
  });

  it("serves the terms and privacy markdown", async () => {
    const terms = await client.get("/api/legal/terms");
    const privacy = await client.get("/api/legal/privacy");

    expect(terms.status).toBe(200);
    expect(terms.headers.get("content-type")).toContain("text/markdown");
    expect(await terms.text()).toContain("# Terms and Conditions");
    expect(privacy.status).toBe(200);
    expect(await privacy.text()).toContain("Privacy");
  });
});

describe("user locale", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("requires a session", async () => {
    const client = new TestClient(harness);

    expect((await client.get("/api/user/locale")).status).toBe(401);
    expect((await client.send("PUT", "/api/user/locale", { body: { locale: "es" } })).status).toBe(
      401,
    );
  });

  it("stores and returns the locale for the signed-in user", async () => {
    const client = new TestClient(harness);
    const account = await signedInUser(harness, client);

    const put = await client.send("PUT", "/api/user/locale", { body: { locale: "es" } });
    expect(put.status).toBe(200);
    expect(await client.json(put)).toEqual({ success: true, locale: "es" });

    const get = await client.get("/api/user/locale");
    expect(await client.json(get)).toEqual({ locale: "es" });

    const row = await getDb(harness.env)
      .select({ locale: user.locale })
      .from(user)
      .where(eq(user.id, account.id))
      .get();
    expect(row?.locale).toBe("es");
  });

  it("rejects locales other than en and es", async () => {
    const client = new TestClient(harness);
    await signedInUser(harness, client);

    const response = await client.send("PUT", "/api/user/locale", { body: { locale: "fr" } });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Invalid locale value. Must be 'en' or 'es'",
    });
  });
});

describe("avatar upload and serving", () => {
  let harness: Harness;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness.close();
  });

  it("requires a session", async () => {
    const response = await new TestClient(harness).send("POST", "/api/user/avatar", {
      body: avatarForm(pngBytes(), "a.png", "image/png"),
    });

    expect(response.status).toBe(401);
  });

  it("accepts PNG, JPEG and WEBP by magic bytes and serves the stored object", async () => {
    const client = new TestClient(harness);
    await signedInUser(harness, client);

    const png = await client.send("POST", "/api/user/avatar", {
      body: avatarForm(pngBytes(), "a.png", "image/png"),
    });
    expect(png.status).toBe(200);
    expect(await client.json(png)).toEqual({ success: true, message: "Avatar updated" });

    const session = await client.json<{ avatarUrl?: string }>(
      await client.get("/api/auth/session"),
    );
    expect(session.avatarUrl).toMatch(/^\/api\/files\/avatars\/c[0-9a-z]{24}\.png$/);

    const served = await client.get(session.avatarUrl ?? "");
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/png");
    expect(served.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");

    const jpeg = await client.send("POST", "/api/user/avatar", {
      body: avatarForm(jpegBytes(), "a.jpg", "image/jpeg"),
    });
    const webp = await client.send("POST", "/api/user/avatar", {
      body: avatarForm(webpBytes(), "a.webp", "image/webp"),
    });
    expect(jpeg.status).toBe(200);
    expect(webp.status).toBe(200);
  });

  it("refuses files whose content is not an allowed image, even when labelled as one", async () => {
    const client = new TestClient(harness);
    await signedInUser(harness, client);
    const text = new TextEncoder().encode("<svg onload=alert(1)></svg>");

    const response = await client.send("POST", "/api/user/avatar", {
      body: avatarForm(text, "evil.png", "image/png"),
    });

    expect(response.status).toBe(400);
    expect(await client.json(response)).toEqual({
      error: true,
      message: "Unsupported image type. Use PNG, JPEG or WEBP",
    });
  });

  it("refuses files larger than 1 MB", async () => {
    const client = new TestClient(harness);
    await signedInUser(harness, client);

    const response = await client.send("POST", "/api/user/avatar", {
      body: avatarForm(pngBytes(1_024 * 1_024 + 1), "big.png", "image/png"),
    });

    expect(response.status).toBe(413);
  });

  it("deletes the previous avatar object when a new one is uploaded", async () => {
    const client = new TestClient(harness);
    await signedInUser(harness, client);

    await client.send("POST", "/api/user/avatar", {
      body: avatarForm(pngBytes(), "1.png", "image/png"),
    });
    const first = await client.json<{ avatarUrl?: string }>(await client.get("/api/auth/session"));
    const firstKey = `avatars/${(first.avatarUrl ?? "").split("/").pop() ?? ""}`;
    expect(await harness.env.FILES.head(firstKey)).not.toBeNull();

    await client.send("POST", "/api/user/avatar", {
      body: avatarForm(jpegBytes(), "2.jpg", "image/jpeg"),
    });

    expect(await harness.env.FILES.head(firstKey)).toBeNull();
  });

  it("returns 404 for missing or malformed avatar keys", async () => {
    const client = new TestClient(harness);

    expect((await client.get("/api/files/avatars/cmissing00000000000000000.png")).status).toBe(404);
    expect((await client.get("/api/files/avatars/..%2Fsecret.png")).status).toBe(404);
    expect((await client.get("/api/files/avatars/evil.exe")).status).toBe(404);
  });
});
