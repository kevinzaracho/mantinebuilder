import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@lib/api/api-client";
import type { AdminSessionUser } from "@mantinebuilder/shared/types";

/**
 * Hook to get the current admin session user info
 */
export function useAdminSession() {
  return useQuery({
    queryKey: ["admin", "session"],
    queryFn: () => apiGet<AdminSessionUser>("/admin/auth/session"),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}
