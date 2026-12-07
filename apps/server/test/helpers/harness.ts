import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getPlatformProxy } from "wrangler";
import type { Hono } from "hono";
import { createApp } from "../../src/app";
import type { AppEnv, Env } from "../../src/env";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** Vars for tests. Mirrors .dev.vars without reading any secret from disk. */
export const TEST_VARS = {
  ENVIRONMENT: "development",
  CORS_ALLOWED_ORIGINS:
    "http://localhost:5200,https://app.mantinebuilder.test:5200,https://auth.mantinebuilder.test:5201,https://admin.mantinebuilder.test:5202",
  COOKIE_DOMAIN: ".mantinebuilder.test",
  COOKIE_SECURE: "true",
  COOKIE_SAMESITE: "Lax",
  PUBLIC_API_URL: "",
  APP_URL: "https://app.mantinebuilder.test:5200",
  AUTH_URL: "https://auth.mantinebuilder.test:5201",
  PREVIEW_URL: "https://preview.mantinebuilder.test:5204",
  MAILGUN_DOMAIN: "mg.mantinebuilder.test",
  MAILGUN_FROM: "no-reply@mantinebuilder.test",
  MAILGUN_API_URL: "https://api.mailgun.net",
  PASSWORD_PEPPER: "test-pepper-not-a-secret",
} as const;

/** Fake Rate Limiting binding. Allows everything unless the test supplies its own. */
export function allowAllRateLimiter(): RateLimit {
  return { limit: async () => ({ success: true }) } as unknown as RateLimit;
}

export interface Harness {
  /** Full Worker environment: real local D1 and R2, test vars, rate limiter fake. */
  env: Env;
  /** The Hono app under test. */
  app: Hono<AppEnv>;
  /** Runs one request through the app with the harness env. */
  request(input: string, init?: RequestInit): Promise<Response>;
  /** Stops the local workerd process. Call from afterAll. */
  close(): Promise<void>;
}

/** Splits drizzle-kit output on its statement breakpoint marker, in migration order. */
export function readMigrationStatements(): string[] {
  const dir = `${ROOT}/migrations`;
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  return files.flatMap((file) =>
    readFileSync(`${dir}/${file}`, "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0),
  );
}

async function applyMigrations(db: D1Database): Promise<void> {
  const statements = readMigrationStatements().map((statement) => db.prepare(statement));
  await db.batch(statements);
}

/**
 * Creates an isolated test environment: a fresh in-memory D1 database with every migration
 * applied, and R2 bucket, through wrangler's getPlatformProxy. Call once per test file.
 */
export async function createHarness(overrides: Partial<Env> = {}): Promise<Harness> {
  const proxy = await getPlatformProxy<{ DB: D1Database; FILES: R2Bucket }>({
    configPath: `${ROOT}/wrangler.jsonc`,
    persist: false,
    remoteBindings: false,
  });

  const base = proxy.env as unknown as Pick<Env, "DB" | "FILES">;
  const env: Env = {
    ...TEST_VARS,
    DB: base.DB,
    FILES: base.FILES,
    RATE_LIMITER: allowAllRateLimiter(),
    RATE_LIMITER_STANDARD: allowAllRateLimiter(),
    ...overrides,
  };

  await applyMigrations(env.DB);

  const app = createApp();
  return {
    env,
    app,
    request: async (input, init) => app.request(input, init, env),
    close: () => proxy.dispose(),
  };
}
