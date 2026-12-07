/**
 * Plans: the signed-in user's plan and limits, the upgrade dialog shown at a limit, and the Pro
 * waitlist.
 *
 * Features call `openPlanLimitDialog(error)` for a refusal that does not reach React Query (the
 * dialog also opens by itself for failed queries and mutations). It returns true when it handled
 * the error, so the caller can skip its own message.
 */
export { UpgradeDialogHost } from "./components/UpgradeDialogHost";
export { openPlanLimitDialog } from "./store/upgrade-store";
export { planLimitFromError } from "./model/plan-limit";
export { usePlan, MY_PLAN_QUERY_KEY } from "./hooks/usePlan";
export type { MyPlan, PlanLimitFailure, PlanLimits, PlanName } from "./model/types";
