import { apiGet, apiPost } from "@lib/api/api-client";
import type { MyPlan } from "../model/types";

/** GET /api/me/plan: the plan, its limits and today's usage. */
export function fetchMyPlan(signal?: AbortSignal): Promise<MyPlan> {
  return apiGet<MyPlan>("/me/plan", { signal });
}

export interface JoinWaitlistInput {
  email: string;
  /** The screen that offered the waitlist, e.g. "upgrade-dialog". */
  source: string;
}

/** POST /api/plans/waitlist. The answer does not say whether the email was already listed. */
export function joinProWaitlist(input: JoinWaitlistInput): Promise<{ ok: true }> {
  return apiPost<{ ok: true }>("/plans/waitlist", input);
}
