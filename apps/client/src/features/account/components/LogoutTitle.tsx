import { LANDING_APP_URL } from "@lib/app-urls";
import { Group, Loader, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { apiPost } from "@lib/api/api-client";

const landingUrl = LANDING_APP_URL;

export function LogoutTitle() {
  const { t } = useTranslation("account");

  const { querySessionUser } = useQuerySessionUser();

  useQuery({
    queryKey: ["logout", querySessionUser.data],
    queryFn: async ({ signal }) => {
      await apiPost("/auth/logout", undefined, { signal });

      // Clear guest mode flags to prevent guard from keeping user in app
      localStorage.removeItem("mantinebuilder:guest-mode");
      localStorage.removeItem("mantinebuilder:guest-visited");

      // Redirect immediately to landing page review form
      // Use replace to prevent back button issues
      window.location.replace(`${landingUrl}/review`);
    },
  });

  return (
    <Group gap={"xs"}>
      <Loader color="red" size={"xs"} />

      <Text inherit>{t("signingOut")}</Text>
    </Group>
  );
}
