import { useQuery } from "@tanstack/react-query";
import { MINUTE_MS } from "@mantinebuilder/shared/constants";
import { fetchMyPlan } from "../api/plans-api";

export const MY_PLAN_QUERY_KEY = ["plans", "me"] as const;

/**
 * The signed-in user's plan, limits and usage (`GET /api/me/plan`). Cached for five minutes; the
 * dialog that explains a refusal reads it only while open.
 */
export function usePlan(options: { enabled?: boolean } = {}) {
  const query = useQuery({
    queryKey: MY_PLAN_QUERY_KEY,
    queryFn: ({ signal }) => fetchMyPlan(signal),
    staleTime: 5 * MINUTE_MS,
    enabled: options.enabled ?? true,
  });

  const data = query.data;
  return {
    data,
    plan: data?.plan ?? null,
    limits: data?.limits ?? null,
    usage: data?.usage ?? null,
    isPro: data?.plan === "pro",
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
  };
}
