import { eq, sql } from "drizzle-orm";
import { HOUR_MS, MINUTE_MS } from "@shared/constants/durations";
import { getDb } from "../db/client";
import { rateLimitCounter } from "../db/schema";
import { type AppContext, type Env, isProduction } from "../env";
import { logger } from "./logger";

/**
 * Rate limit tiers protected by the same endpoints as the Node server.
 *
 * - authStrict / authStandard use the Workers Rate Limiting bindings. Those bindings have one
 *   fixed limit per binding and periods of 10 or 60 s only.
 * - passwordRecovery (15 min) and signUp (1 h) use a fixed-window counter in D1, because the
 *   binding cannot express those windows.
 */
export type RateLimitTier = "authStrict" | "authStandard" | "passwordRecovery" | "signUp";

interface BindingTier {
  kind: "binding";
  keyPrefix: string;
  binding: "RATE_LIMITER" | "RATE_LIMITER_STANDARD";
  /** Used only when the binding is missing (tests, bare local setups). Per isolate. */
  fallbackMax: { production: number; development: number };
  windowMs: number;
}

interface CounterTier {
  kind: "counter";
  keyPrefix: string;
  windowMs: number;
  max: { production: number; development: number };
}

const TIERS: Record<RateLimitTier, BindingTier | CounterTier> = {
  authStrict: {
    kind: "binding",
    keyPrefix: "auth",
    binding: "RATE_LIMITER",
    fallbackMax: { production: 10, development: 50 },
    windowMs: MINUTE_MS,
  },
  authStandard: {
    kind: "binding",
    keyPrefix: "auth",
    binding: "RATE_LIMITER_STANDARD",
    fallbackMax: { production: 20, development: 100 },
    windowMs: MINUTE_MS,
  },
  passwordRecovery: {
    kind: "counter",
    keyPrefix: "recovery",
    windowMs: 15 * MINUTE_MS,
    max: { production: 5, development: 20 },
  },
  signUp: {
    kind: "counter",
    keyPrefix: "signup",
    windowMs: HOUR_MS,
    max: { production: 5, development: 20 },
  },
};

/** In-memory fallback for binding tiers (per isolate; not shared between Workers). */
const memoryStore = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Client IP for the rate limit key. CF-Connecting-IP is set by Cloudflare and cannot be
 * spoofed by the client, so it wins over X-Forwarded-For.
 */
export function clientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) {
    return cfIp;
  }
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstForwarded = forwardedFor?.split(",")[0]?.trim();
  if (firstForwarded) {
    return firstForwarded;
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  return "unknown";
}

function limitFor(env: Env, max: { production: number; development: number }): number {
  return isProduction(env) ? max.production : max.development;
}

async function checkBinding(env: Env, tier: BindingTier, key: string): Promise<RateLimitDecision> {
  const binding = env[tier.binding];
  if (binding) {
    try {
      const outcome = await binding.limit({ key });
      return { allowed: outcome.success, retryAfterSeconds: outcome.success ? 0 : 60 };
    } catch (error) {
      logger.error("[rate-limit] Binding error, falling back to memory:", error);
    }
  }
  return checkMemory(key, limitFor(env, tier.fallbackMax), tier.windowMs);
}

function checkMemory(key: string, max: number, windowMs: number): RateLimitDecision {
  const now = Date.now();
  const entry = memoryStore.get(key);
  if (!entry || now >= entry.resetAt) {
    memoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= max) {
    return { allowed: false, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

async function checkCounter(env: Env, tier: CounterTier, key: string): Promise<RateLimitDecision> {
  const now = Date.now();
  const max = limitFor(env, tier.max);
  const db = getDb(env);

  // Fixed window: the first hit opens the window, later hits within it increment the count.
  const [row] = await db
    .insert(rateLimitCounter)
    .values({ key, count: 1, resetAt: new Date(now + tier.windowMs) })
    .onConflictDoUpdate({
      target: rateLimitCounter.key,
      set: {
        count: sql`CASE WHEN ${rateLimitCounter.resetAt} <= ${now} THEN 1 ELSE ${rateLimitCounter.count} + 1 END`,
        resetAt: sql`CASE WHEN ${rateLimitCounter.resetAt} <= ${now} THEN ${now + tier.windowMs} ELSE ${rateLimitCounter.resetAt} END`,
      },
    })
    .returning({ count: rateLimitCounter.count, resetAt: rateLimitCounter.resetAt });

  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (row.count > max) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((row.resetAt.getTime() - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Checks a tier for the caller's IP. Returns the decision without building a response. */
export async function checkRateLimit(
  c: AppContext,
  tierName: RateLimitTier,
): Promise<RateLimitDecision> {
  const tier = TIERS[tierName];
  const key = `${tier.keyPrefix}:${clientIp(c.req.raw)}`;
  if (tier.kind === "binding") {
    return checkBinding(c.env, tier, key);
  }
  return checkCounter(c.env, tier, key);
}

/** The 429 response used by every protected endpoint. */
export function rateLimitedResponse(retryAfterSeconds: number): Response {
  return new Response(
    JSON.stringify({
      error: true,
      message: "Too many requests. Please try again later.",
      retryAfterSeconds,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Remaining": "0",
      },
    },
  );
}

/**
 * Enforces a tier. Returns a 429 Response to send back, or null to continue.
 *
 * @example
 * const limited = await enforceRateLimit(c, "authStrict");
 * if (limited) return limited;
 */
export async function enforceRateLimit(
  c: AppContext,
  tierName: RateLimitTier,
): Promise<Response | null> {
  const decision = await checkRateLimit(c, tierName);
  if (!decision.allowed) {
    return rateLimitedResponse(decision.retryAfterSeconds);
  }
  return null;
}

/**
 * Clears a counter tier after a successful action (sign-in clears authStrict in the Node
 * server). Binding tiers cannot be reset, so this is a no-op for them: see the report.
 */
export async function resetRateLimit(c: AppContext, tierName: RateLimitTier): Promise<void> {
  const tier = TIERS[tierName];
  if (tier.kind !== "counter") {
    return;
  }
  const key = `${tier.keyPrefix}:${clientIp(c.req.raw)}`;
  const db = getDb(c.env);
  await db.delete(rateLimitCounter).where(eq(rateLimitCounter.key, key));
}
