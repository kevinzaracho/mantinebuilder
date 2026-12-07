/**
 * Responses of the plan and AI usage admin endpoints (apps/server/src/routes/plans/admin.ts).
 * Kept here, not in @mantinebuilder/shared, because only the admin reads them.
 */

export interface PlanLimitsView {
  /** null = unlimited */
  projects: number | null;
  /** null = unlimited */
  collaboratorsPerProject: number | null;
  aiRequestsPerDay: number;
}

export interface AdminAiUsageDay {
  /** UTC day, YYYY-MM-DD */
  date: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number | null;
}

export interface AdminAiUsageTopUser {
  userId: string;
  username: string;
  email: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number | null;
}

export interface AdminAiUsage {
  model: string;
  pricing: {
    pricesAsOf: string;
    perMillionTokens: { inputPerMTok: number; outputPerMTok: number } | null;
  };
  window: { days: number; from: string; to: string };
  totals: {
    requests: number;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number | null;
  };
  daily: AdminAiUsageDay[];
  topUsers: AdminAiUsageTopUser[];
}

export interface AdminPlansOverview {
  totalUsers: number;
  waitlistCount: number;
  plans: Array<{ plan: "free" | "pro"; users: number; limits: PlanLimitsView }>;
}

export interface AdminWaitlistItem {
  id: string;
  email: string;
  source: string;
  userId: string | null;
  username: string | null;
  createdAt: string;
}
