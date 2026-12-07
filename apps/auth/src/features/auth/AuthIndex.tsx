import { Anchor, Button, Divider, FocusTrap, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { modals } from "@mantine/modals";
import { IconLogin2, IconPlus, IconUserQuestion } from "@tabler/icons-react";
import { Link } from "react-router";
import { EasySignInOptions } from "./components/EasySignInOptions";
import { LogoText } from "./components/LogoText";
import { TermsOrPrivacy } from "./TermsOrPrivacy";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { useGuestMode } from "./hooks/useGuestMode";

export function AuthIndex() {
  const { t } = useTranslation("auth");
  const { getAuthPath, getRedirectUrl } = useAuthRedirect();
  const { enableGuestMode } = useGuestMode();

  return (
    <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
      <FocusTrap>
        <Stack gap={"lg"}>
          <LogoText />

          <Title>{t("welcome")}</Title>

          <EasySignInOptions redirectUrl={getRedirectUrl()} />

          <Stack py={"md"}>
            <Button
              component={Link}
              to={getAuthPath("/auth/new")}
              variant="gradient"
              leftSection={<IconPlus size={"1.25rem"} />}
            >
              {t("createNewAccount")}
            </Button>

            <Button
              component={Link}
              to={getAuthPath("/auth/login")}
              variant="default"
              leftSection={<IconLogin2 size={"1.25rem"} />}
            >
              {t("alreadyHaveAccount")}
            </Button>
          </Stack>

          {/* Guest mode option */}
          <Divider label={t("orContinueAsGuest")} labelPosition="center" />

          <Button
            variant="subtle"
            color="orange"
            leftSection={<IconUserQuestion size={"1.25rem"} />}
            onClick={enableGuestMode}
          >
            {t("continueAsGuest")}
          </Button>

          <Text size="xs" c="orange" ta={"center"}>
            {t("guestModeWarning")}
          </Text>

          <Text size="xs" c="dimmed" ta={"center"}>
            {t("byAgreeing")} <br />{" "}
            <Anchor
              component="button"
              type="button"
              onClick={() => {
                modals.open({
                  overlayProps: {
                    backgroundOpacity: 1,
                  },
                  title: <LogoText />,
                  size: "xl",
                  children: <TermsOrPrivacy toLoad="terms" />,
                });
              }}
            >
              {t("termsOfService")}
            </Anchor>{" "}
            {t("and")}{" "}
            <Anchor
              component="button"
              type="button"
              onClick={() => {
                modals.open({
                  overlayProps: {
                    backgroundOpacity: 1,
                  },
                  title: <LogoText />,
                  size: "xl",
                  children: <TermsOrPrivacy toLoad="privacy" />,
                });
              }}
            >
              {t("privacyPolicy")}
            </Anchor>
            .
          </Text>
        </Stack>
      </FocusTrap>
    </Paper>
  );
}
