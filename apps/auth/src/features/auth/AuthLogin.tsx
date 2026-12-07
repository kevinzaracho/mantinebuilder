import { focusOnMount } from "@mantinebuilder/shared/utils";
import {
  Alert,
  Anchor,
  Button,
  Fieldset,
  FocusTrap,
  Group,
  Paper,
  PasswordInput,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconArrowLeft, IconLock, IconShieldLock, IconUser } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { LogoText } from "./components/LogoText";
import { useQueryAuthChecker } from "./hooks/useQueryAuthChecker";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { useGuestMode } from "./hooks/useGuestMode";
import {
  signInWithPassword,
  type SignInInput,
  type SignInOutcome,
  type SubmitPhase,
} from "./lib/password-flows";
import { getErrorMessage } from "@lib/api/api-errors";
import { redirectTo } from "@lib/navigation";

export function AuthLogin() {
  const [saveAsEasySignIn, setSaveAsEasySignIn] = useState(false);
  const [phase, setPhase] = useState<SubmitPhase>("idle");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { getAuthPath, getRedirectUrl, getRedirectParam } = useAuthRedirect();
  const redirectParam = getRedirectParam();
  const { t } = useTranslation("auth");
  const { disableGuestMode } = useGuestMode();

  // Get pre-filled identifier from URL (used when redirected from failed easy sign-in)
  const prefilledIdentifier = searchParams.get("identifier") ?? "";

  const { queryAuthChecker } = useQueryAuthChecker();

  const mutationAuthLogin = useMutation({
    mutationKey: ["auth", "login"],
    // The variables hold the typed password: drop them with the screen, not after 5 minutes.
    gcTime: 0,
    mutationFn: async (data: SignInInput): Promise<SignInOutcome> => {
      const outcome = await signInWithPassword(data, setPhase);

      if (outcome.status === "email-not-verified") {
        // The account exists but its email was never confirmed: finish that first.
        void navigate(
          `/auth/new/confirm?email=${encodeURIComponent(outcome.email)}${redirectParam ? `&redirect=${encodeURIComponent(redirectParam)}` : ""}`,
        );
        return outcome;
      }

      if (outcome.status === "rejected") {
        notifications.hide("auth-login-error-general");
        notifications.show({
          id: "auth-login-error-general",
          color: "red",
          title: t("loginError"),
          message: outcome.message,
          autoClose: 5000,
        });
        return outcome;
      }

      if (outcome.status === "signed-in") {
        // Login successful - refetch auth status and wait for it to complete
        const refetchResult = await queryAuthChecker.refetch();

        // Only navigate if we confirmed authentication
        if (refetchResult.data === "authenticated") {
          // Disable guest mode now that user is logged in
          disableGuestMode();
          redirectTo(getRedirectUrl());
        } else {
          // Cookie may not have been saved - show error
          console.error("[AuthLogin] Login succeeded but auth check failed:", refetchResult.data);
          notifications.show({
            id: "auth-login-cookie-error",
            color: "red",
            title: t("loginError"),
            message: t("sessionNotEstablished"),
            autoClose: 10000,
          });
        }
      }

      return outcome;
    },
    onError: (error) => {
      notifications.hide("auth-login-error-general");
      notifications.show({
        id: "auth-login-error-general",
        color: "red",
        title: t("loginError"),
        message: getErrorMessage(error),
        autoClose: 5000,
      });
    },
    onSettled: () => {
      setPhase("idle");
    },
  });

  const legacyAccount = mutationAuthLogin.data?.status === "password-reset-required";
  const attemptedIdentifier = mutationAuthLogin.variables?.identifier ?? "";
  const forgotPasswordPath = getAuthPath(
    `/auth/forgot-password${attemptedIdentifier ? `?identifier=${encodeURIComponent(attemptedIdentifier.trim())}` : ""}`,
  );

  return (
    <>
      <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
        <Stack gap={"lg"}>
          <LogoText />

          <Stack gap={"xs"}>
            <Title order={2}>{t("welcomeBack")}</Title>

            <Text c={"dimmed"}>{t("enterCredentials")}</Text>
          </Stack>

          {legacyAccount ? (
            <Alert
              color="yellow"
              icon={<IconShieldLock size="1rem" />}
              title={t("passwordResetRequired")}
              data-testid="legacy-password-alert"
            >
              <Stack gap="xs">
                <Text size="sm">{t("legacyPasswordMessage")}</Text>

                <Button
                  component={Link}
                  to={forgotPasswordPath}
                  size="xs"
                  variant="light"
                  color="yellow"
                >
                  {t("legacyPasswordAction")}
                </Button>
              </Stack>
            </Alert>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();

              if (mutationAuthLogin.isPending) {
                return;
              }

              const formData = new FormData(e.currentTarget);

              const data: SignInInput = {
                identifier: formData.get("identifier") as string,
                password: formData.get("password") as string,
                ...(saveAsEasySignIn ? { easySignIn: true } : {}),
              };

              mutationAuthLogin.mutate(data);
            }}
          >
            <FocusTrap>
              <Fieldset variant="unstyled">
                <Stack gap={"xl"}>
                  <Stack>
                    <Stack about="email-and-password-inputs">
                      <TextInput
                        onChange={() => {
                          mutationAuthLogin.reset();
                        }}
                        name="identifier"
                        autoComplete="username"
                        defaultValue={prefilledIdentifier}
                        disabled={mutationAuthLogin.isPending}
                        ref={prefilledIdentifier ? undefined : focusOnMount}
                        placeholder={t("emailOrUsernamePlaceholder")}
                        aria-label={t("emailOrUsername")}
                        leftSectionPointerEvents="none"
                        leftSection={<IconUser size={"1rem"} />}
                        type="text"
                        withAsterisk
                      />

                      <PasswordInput
                        onChange={() => {
                          mutationAuthLogin.reset();
                        }}
                        name="password"
                        autoComplete="current-password"
                        disabled={mutationAuthLogin.isPending}
                        ref={prefilledIdentifier ? focusOnMount : undefined}
                        placeholder={t("password")}
                        aria-label={t("password")}
                        leftSectionPointerEvents="none"
                        leftSection={<IconLock size={"1rem"} />}
                        type="password"
                        withAsterisk
                      />
                    </Stack>

                    <Group justify="space-between">
                      <Anchor
                        c={mutationAuthLogin.isPending ? "dimmed" : undefined}
                        size="sm"
                        component={Link}
                        to={getAuthPath("/auth/forgot-password")}
                        onClick={(e) => {
                          if (mutationAuthLogin.isPending) {
                            e.preventDefault();
                          }
                        }}
                      >
                        {t("forgotPassword")}
                      </Anchor>

                      <Switch
                        label={t("rememberMe")}
                        labelPosition="left"
                        checked={saveAsEasySignIn}
                        onChange={(event) => setSaveAsEasySignIn(event.currentTarget.checked)}
                      />
                    </Group>
                  </Stack>

                  <Stack gap="xs">
                    {phase === "securing" ? (
                      <Text component="output" display="block" size="xs" c="dimmed" ta="center">
                        {t("securingPassword")}
                      </Text>
                    ) : null}

                    <Group justify="space-between">
                      <Anchor
                        c={mutationAuthLogin.isPending ? "dimmed" : undefined}
                        size="sm"
                        component={Link}
                        to={getAuthPath("/auth")}
                        onClick={(e) => {
                          if (mutationAuthLogin.isPending) {
                            e.preventDefault();
                          }
                        }}
                      >
                        <Group gap={"xs"}>
                          <IconArrowLeft size={"1rem"} />

                          <Text inherit>{t("goBack")}</Text>
                        </Group>
                      </Anchor>

                      <Button
                        loading={mutationAuthLogin.isPending}
                        disabled={mutationAuthLogin.isPending}
                        type="submit"
                      >
                        {t("login")}
                      </Button>
                    </Group>
                  </Stack>
                </Stack>
              </Fieldset>
            </FocusTrap>
          </form>
        </Stack>
      </Paper>
    </>
  );
}
