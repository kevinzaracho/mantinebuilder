import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Markdown from "react-markdown";

export function useQueryFetchTermsOrPrivacy({
  toLoad = "terms",
}: {
  toLoad?: "terms" | "privacy";
}) {
  const queryFetchTermsOrPrivacy = useQuery({
    queryKey: ["terms-or-privacy", toLoad],
    queryFn: async ({ signal }) => {
      const response = await fetch(apiBaseUrl(import.meta.env.VITE_API_URL) + `/legal/${toLoad}`, {
        signal,
      });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      const text = await response.text();

      if (text.trim().length !== 0) {
        return <Markdown>{text}</Markdown>;
      }

      return text;
    },
    placeholderData: keepPreviousData,
  });

  return { queryFetchTermsOrPrivacy };
}
