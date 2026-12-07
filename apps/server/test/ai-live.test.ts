import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import type { Env } from "../src/env";
import { type Harness, createHarness } from "./helpers/harness";
import { clientFor, seedProject, seedUser } from "./projects/fixtures";

/*
 * Opt-in live smoke test: one tiny request through the real proxy to the real Anthropic API.
 * It runs only with AI_LIVE_TEST=1 and costs a fraction of a cent. The key comes from the
 * environment or from apps/server/.dev.vars and is never printed.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LIVE = process.env["AI_LIVE_TEST"] === "1";

function liveKey(): string | undefined {
  const fromEnv = process.env["ANTHROPIC_API_KEY"]?.trim();
  if (fromEnv) return fromEnv;
  const file = resolve(ROOT, ".dev.vars");
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^ANTHROPIC_API_KEY=(.*)$/.exec(line.trim());
    if (match) {
      const value = (match[1] ?? "").trim().replace(/^["']|["']$/g, "");
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

describe.skipIf(!LIVE)("AI proxy, live smoke test (AI_LIVE_TEST=1)", () => {
  let harness: Harness;

  beforeAll(async () => {
    const key = liveKey();
    if (!key) {
      throw new Error(
        "ANTHROPIC_API_KEY is not set in the environment or in apps/server/.dev.vars",
      );
    }
    harness = await createHarness({ ANTHROPIC_API_KEY: key } as unknown as Partial<Env>);
  });

  afterAll(async () => {
    await harness?.close();
  });

  it("streams a tiny answer from the real API through the proxy", async () => {
    const userId = await seedUser(harness, "ai_live_user");
    const projectId = await seedProject(harness, "AI live project", [{ userId, role: "editor" }]);
    const client = await clientFor(harness, userId);

    const response = await client.send("POST", "/api/ai/v1/messages", {
      body: {
        model: "claude-haiku-5-5",
        max_tokens: 64,
        output_config: { effort: "low" },
        messages: [{ role: "user", content: "Reply with the single word: pong" }],
        stream: true,
      },
      headers: {
        "x-mantinebuilder-project-id": projectId,
        "x-mantinebuilder-ai-feature": "smoke.test",
      },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const text = await response.text();
    expect(text).toContain("event: message_start");
    expect(text).toContain("event: message_stop");
    // Report the outcome without the key: the stop reason and the reply text, if any.
    const stop = /"stop_reason":"([a-z_]+)"/.exec(text)?.[1] ?? "unknown";
    const reply = [...text.matchAll(/"text":"((?:[^"\\]|\\.)*)"/g)]
      .map((match) => match[1])
      .join("");
    process.stdout.write(
      `[ai-live] status=200 stop_reason=${stop} reply=${JSON.stringify(reply.slice(0, 80))}\n`,
    );

    const usage = await client.json<Record<string, unknown>>(await client.get("/api/ai/usage"));
    expect(usage).toMatchObject({ used: 1, model: "claude-opus-5-5" });
  }, 120_000);
});
