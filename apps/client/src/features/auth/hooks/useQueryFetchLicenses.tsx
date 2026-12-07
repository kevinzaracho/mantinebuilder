import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { LicensesResponse } from "@shared/types";

export function useQueryFetchLicenses() {
  const queryFetchLicenses = useQuery<LicensesResponse>({
    queryKey: ["licenses"],
    queryFn: async () => {
      // Lazy load the licenses.json file bundled with the client
      const licensesData = await import("@/generated/licenses.json");
      return licensesData.default as LicensesResponse;
    },
    placeholderData: keepPreviousData,
    staleTime: Infinity, // Licenses are bundled at build time, never change
  });

  return { queryFetchLicenses };
}
