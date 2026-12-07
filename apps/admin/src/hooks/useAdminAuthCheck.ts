import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@lib/api/api-client";

/**
 * Hook to check if the current admin session is valid
 */
export function useAdminAuthCheck() {
  return useQuery({
    queryKey: ["admin", "auth-check"],
    queryFn: async () => {
      const response = await apiGet<{ authenticated: boolean }>("/admin/auth/check");
      return response;
    },
    retry: false,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Returns whether the admin is authenticated based on auth check
 */
export function useIsAdminAuthenticated() {
  const { data, isLoading, isError } = useAdminAuthCheck();
  return {
    isAuthenticated: data?.authenticated === true,
    isLoading,
    isError,
  };
}
