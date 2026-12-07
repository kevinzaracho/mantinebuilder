import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@lib/api/api-client";
import type { AdminSetupStatusResponse } from "@mantinebuilder/shared/types";

/**
 * Hook to check if an admin account already exists (for first-run setup detection)
 */
export function useAdminSetupStatus() {
  return useQuery({
    queryKey: ["admin", "setup-status"],
    queryFn: () => apiGet<AdminSetupStatusResponse>("/admin/auth/setup-status"),
    staleTime: 1000 * 30,
  });
}
