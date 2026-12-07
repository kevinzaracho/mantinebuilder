import { create } from "zustand";
import { planLimitFromError } from "../model/plan-limit";
import type { PlanLimitFailure } from "../model/types";

interface UpgradeDialogState {
  /** The refusal the dialog explains, or null when it is closed. */
  failure: PlanLimitFailure | null;
  show: (failure: PlanLimitFailure) => void;
  close: () => void;
}

export const useUpgradeDialogStore = create<UpgradeDialogState>()((set) => ({
  failure: null,
  show: (failure) => set({ failure }),
  close: () => set({ failure: null }),
}));

/**
 * Opens the upgrade dialog when `error` is a plan-limit refusal. Returns true when it did, so a
 * caller can skip its own error message:
 *
 *   if (openPlanLimitDialog(error)) return;
 */
export function openPlanLimitDialog(error: unknown): boolean {
  const failure = planLimitFromError(error);
  if (!failure) return false;
  useUpgradeDialogStore.getState().show(failure);
  return true;
}
