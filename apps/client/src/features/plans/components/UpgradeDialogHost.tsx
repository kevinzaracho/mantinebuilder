import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { openPlanLimitDialog, useUpgradeDialogStore } from "../store/upgrade-store";
import { UpgradeDialog } from "./UpgradeDialog";

/**
 * Mounted once in the Mantine provider. Shows the upgrade dialog when any query or mutation fails
 * with a plan-limit code (PLAN_LIMIT_* or AI_QUOTA_EXCEEDED), so features need no code of their
 * own for it. Calls that bypass React Query can pass their error to `openPlanLimitDialog`.
 */
export function UpgradeDialogHost() {
  const queryClient = useQueryClient();
  const failure = useUpgradeDialogStore((state) => state.failure);
  const close = useUpgradeDialogStore((state) => state.close);
  // Not suspending: the host is above every screen, and the dialog strings load in the background.
  const { i18n } = useTranslation("plans", { useSuspense: false });

  useEffect(() => {
    void i18n.loadNamespaces("plans");
  }, [i18n]);

  useEffect(() => {
    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") {
        openPlanLimitDialog(event.action.error);
      }
    });
    const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") {
        openPlanLimitDialog(event.action.error);
      }
    });
    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient]);

  if (!failure) return null;
  return <UpgradeDialog failure={failure} onClose={close} />;
}
