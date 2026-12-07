import type { PlanLimitFailure, PlanName } from "./types";

/**
 * Reads a plan-limit refusal from any error the app can get: an `ApiClientError` (its `code` and
 * `details` come from the API body) or a failure that carries `code` and `resetAt` at the top
 * level, like the AI proxy's. Returns null for every other error.
 */
export function planLimitFromError(error: unknown): PlanLimitFailure | null {
  if (typeof error !== "object" || error === null) return null;

  const record = error as Record<string, unknown>;
  const code = typeof record["code"] === "string" ? record["code"] : null;
  if (!code || !isPlanLimitCode(code)) return null;

  const details = readRecord(record["details"]);
  return {
    code,
    plan: readPlan(details["plan"]),
    limit: readCount(details["limit"]),
    used: readCount(details["used"]),
    resetAt: readString(details["resetAt"]) ?? readString(record["resetAt"]),
  };
}

/** AI quota errors and every `PLAN_LIMIT_*` code. */
export function isPlanLimitCode(code: string): boolean {
  return code === "AI_QUOTA_EXCEEDED" || code.startsWith("PLAN_LIMIT_");
}

function readRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function readPlan(value: unknown): PlanName | null {
  return value === "free" || value === "pro" ? value : null;
}

function readCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}
