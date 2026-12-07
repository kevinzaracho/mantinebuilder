import type { Env } from "../../env";

/**
 * AI settings. The bindings and vars (AI_MODEL, AI_DAILY_REQUESTS_*, AI_RATE_LIMITER) are declared
 * in src/env.ts with the rest of the Worker environment. Routes read them through `aiEnv(c)`.
 */

export const AI_DEFAULT_MODEL = "claude-opus-5-5";
const DEFAULT_DAILY_REQUESTS = { free: 60, pro: 1000 } as const;

export type AiEnvVars = Pick<Env, "AI_MODEL" | "AI_DAILY_REQUESTS_FREE" | "AI_DAILY_REQUESTS_PRO">;

export interface AiConfig {
  model: string;
  dailyLimits: { free: number; pro: number };
}

export function aiEnv(c: { env: unknown }): Env {
  return c.env as Env;
}

export function readAiConfig(env: AiEnvVars): AiConfig {
  return {
    model: env.AI_MODEL?.trim() || AI_DEFAULT_MODEL,
    dailyLimits: {
      free: parsePositiveInt(env.AI_DAILY_REQUESTS_FREE, DEFAULT_DAILY_REQUESTS.free),
      pro: parsePositiveInt(env.AI_DAILY_REQUESTS_PRO, DEFAULT_DAILY_REQUESTS.pro),
    },
  };
}

/** Parses a positive integer from a var. Anything else falls back to the default. */
export function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (value === undefined || !/^\d+$/.test(value.trim())) {
    return fallback;
  }
  const parsed = Number(value.trim());
  return parsed > 0 ? parsed : fallback;
}
