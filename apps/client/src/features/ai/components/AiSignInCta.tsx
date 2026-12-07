import { Alert, Button, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

const authUrl = import.meta.env.VITE_AUTH_URL || "https://auth.example.com";

/** The sign-in page, returning to the current path after sign-in (the same way OnlyLogged does). */
export function signInHref(): string {
  const current = window.location.pathname + window.location.search;
  return current !== "/" ? `${authUrl}?redirect=${encodeURIComponent(current)}` : authUrl;
}

/** Shown in place of the composer for guests and local projects: the AI needs an account. */
export function AiSignInCta({ localProject }: { localProject: boolean }) {
  const { t } = useTranslation("ai");
  return (
    <Alert variant="light" color="violet" title={t("cta.title")}>
      <Stack gap="xs">
        <Text size="sm">{localProject ? t("cta.localProject") : t("cta.body")}</Text>
        <Button component="a" href={signInHref()} size="xs" w="fit-content">
          {t("cta.signIn")}
        </Button>
      </Stack>
    </Alert>
  );
}
