import type { Env } from "../../env";
import { readAiConfig } from "../ai/config";
import { PRO_PLAN } from "../ai/quota";

/**
 * Plans and their limits. `User.plan` stores the plan name; any value other than "pro" is treated
 * as free (the same rule the AI quota uses). Limits come from wrangler vars with the defaults below.
 * The AI request limits are read from the AI vars, so there is one source for them.
 */

export const PLAN_FREE = "free";
export const PLAN_PRO = PRO_PLAN;
export type PlanName = typeof PLAN_FREE | typeof PLAN_PRO;

/** `null` means no limit ("unlimited" in the vars). */
export interface PlanLimits {
  projects: number | null;
  collaboratorsPerProject: number | null;
  aiRequestsPerDay: number;
}

const DEFAULT_PROJECTS = { free: 3, pro: null } as const;
const DEFAULT_COLLABORATORS = { free: 3, pro: 25 } as const;

export type PlanEnvVars = Partial<
  Pick<
    Env,
    | "PLAN_FREE_PROJECTS"
    | "PLAN_FREE_COLLABORATORS"
    | "PLAN_PRO_PROJECTS"
    | "PLAN_PRO_COLLABORATORS"
    | "AI_MODEL"
    | "AI_DAILY_REQUESTS_FREE"
    | "AI_DAILY_REQUESTS_PRO"
  >
>;

/** Plan of a stored `User.plan` value. Unknown values are free. */
export function planOf(stored: string | null | undefined): PlanName {
  return stored === PLAN_PRO ? PLAN_PRO : PLAN_FREE;
}

/**
 * Parses one limit var. Blank or invalid values fall back to the default; "unlimited" means no
 * limit; a positive integer is the limit.
 */
export function parseLimit(value: string | undefined, fallback: number | null): number | null {
  const trimmed = value?.trim().toLowerCase();
  if (trimmed === undefined || trimmed === "") return fallback;
  if (trimmed === "unlimited") return null;
  if (!/^\d+$/.test(trimmed)) return fallback;
  const parsed = Number(trimmed);
  return parsed > 0 ? parsed : fallback;
}

/** Limits of both plans, from the Worker environment. */
export function readPlanLimits(env: PlanEnvVars): Record<PlanName, PlanLimits> {
  const ai = readAiConfig(env);
  return {
    [PLAN_FREE]: {
      projects: parseLimit(env.PLAN_FREE_PROJECTS, DEFAULT_PROJECTS.free),
      collaboratorsPerProject: parseLimit(env.PLAN_FREE_COLLABORATORS, DEFAULT_COLLABORATORS.free),
      aiRequestsPerDay: ai.dailyLimits.free,
    },
    [PLAN_PRO]: {
      projects: parseLimit(env.PLAN_PRO_PROJECTS, DEFAULT_PROJECTS.pro),
      collaboratorsPerProject: parseLimit(env.PLAN_PRO_COLLABORATORS, DEFAULT_COLLABORATORS.pro),
      aiRequestsPerDay: ai.dailyLimits.pro,
    },
  };
}

/** True when `owned` projects already reach the limit (a null limit never does). */
export function projectLimitReached(owned: number, limit: number | null): boolean {
  return limit !== null && owned >= limit;
}
