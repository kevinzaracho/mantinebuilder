import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@lib/api/api-client";
import { AI_USAGE_QUERY_KEY } from "../ai-session";

/** `GET /api/ai/usage`: today's requests for the signed-in user. */
export interface AiUsage {
  used: number;
  limit: number;
  resetAt: string;
  plan: string;
  model: string;
}

export function useAiUsage(enabled: boolean) {
  return useQuery({
    queryKey: AI_USAGE_QUERY_KEY,
    queryFn: ({ signal }) => apiGet<AiUsage>("/ai/usage", { signal }),
    enabled,
    staleTime: 60_000,
  });
}

/** Requests left today, never below zero. Null while the usage is not known. */
export function remainingOf(usage: Pick<AiUsage, "used" | "limit"> | undefined): number | null {
  if (!usage) return null;
  return Math.max(0, usage.limit - usage.used);
}
