import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import type { SessionUser } from "@shared/types";
import { changeLanguage, getCurrentLanguage, type SupportedLanguage } from "@lib/i18n";

export function useQuerySessionUser() {
  const querySessionUser = useQuery({
    queryKey: ["session-user"],
    queryFn: async () => {
      const response = await fetch(apiBaseUrl(import.meta.env.VITE_API_URL) + "/auth/session", {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to fetch session user");
      }

      const json = (await response.json()) as SessionUser;

      return json;
    },
  });

  // Sync language from server when user session loads
  useEffect(() => {
    if (querySessionUser.data?.locale) {
      const serverLocale = querySessionUser.data.locale as SupportedLanguage;
      const currentLocale = getCurrentLanguage();

      // Only change if different to avoid unnecessary re-renders
      if (serverLocale !== currentLocale) {
        // Don't save back to server since we're syncing FROM server
        void changeLanguage(serverLocale, false);
      }
    }
  }, [querySessionUser.data?.locale]);

  return { querySessionUser };
}
