/**
 * Contract of `GET /api/me/plan` and of the plan-limit errors (apps/server/src/routes/plans).
 */

export type PlanName = "free" | "pro";

/** `null` means the plan has no limit for that item. */
export interface PlanLimits {
  projects: number | null;
  collaboratorsPerProject: number | null;
  aiRequestsPerDay: number;
}

export interface MyPlan {
  plan: PlanName;
  limits: PlanLimits;
  usage: {
    projects: number;
    aiRequestsToday: number;
  };
}

/**
 * A request refused because of the user's plan. `code` is `AI_QUOTA_EXCEEDED` or any
 * `PLAN_LIMIT_*` code (today `PLAN_LIMIT_PROJECTS`). The numbers are whatever the server sent.
 */
export interface PlanLimitFailure {
  code: string;
  plan: PlanName | null;
  limit: number | null;
  used: number | null;
  /** ISO time when the limit resets (AI quota only). */
  resetAt: string | null;
}
