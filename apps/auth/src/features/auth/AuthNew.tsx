import { focusOnMount } from "@mantinebuilder/shared/utils";
import { evaluatePassword, MIN_PASSWORD_LENGTH } from "@mantinebuilder/shared/auth";
import { PasswordStrengthMeter } from "@mantinebuilder/shared/components";
import {
  Anchor,
  Button,
  Fieldset,
  FocusTrap,
  Group,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { IconArrowLeft, IconLock, IconMail, IconUser } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { LogoText } from "./components/LogoText";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { usePasswordStrengthTranslations } from "./hooks/usePasswordStrengthTranslations";
import {
  signUpWithPassword,
  type SignUpInput,
  type SignUpOutcome,
  type SubmitPhase,
} from "./lib/password-flows";
import { getErrorMessage } from "@lib/api/api-errors";

export function AuthNew() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const { getAuthPath, getRedirectParam } = useAuthRedirect();
  const redirectParam = getRedirectParam();
  const strengthTranslations = usePasswordStrengthTranslations();

  const [password, setPassword] = useState("");
  const [policyError, setPolicyError] = useState(false);
  const [phase, setPhase] = useState<SubmitPhase>("idle");

  const mutationAuthNew = useMutation({
    mutationKey: ["auth", "new"],
    // The variables hold the typed password: drop them with the screen, not after 5 minutes.
    gcTime: 0,
    mutationFn: async (data: SignUpInput): Promise<SignUpOutcome> => {
      const outcome = await signUpWithPassword(data, setPhase);

      if (outcome.status === "created" || outcome.status === "pending-registration") {
        void navigate(
          `/auth/new/confirm?email=${encodeURIComponent(data.email.trim())}${redirectParam ? `&redirect=${encodeURIComponent(redirectParam)}` : ""}`,
        );
        return outcome;
      }

      // Rejected without a field to blame (rate limit, server error): tell the person why.
      if (Object.keys(outcome.fieldErrors).length === 0) {
        notifications.hide("auth-new-error");
        notifications.show({
          id: "auth-new-error",
          color: "red",
          title: t("error"),
          message: outcome.message ?? t("genericError"),
          autoClose: 5000,
        });
      }

      return outcome;
    },
    onError: (error) => {
      notifications.hide("auth-new-error");
      notifications.show({
        id: "auth-new-error",
        color: "red",
        title: t("error"),
        message: getErrorMessage(error),
        autoClose: 5000,
      });
    },
    onSettled: () => {
      setPhase("idle");
    },
  });

  const fieldErrors =
    mutationAuthNew.data?.status === "rejected" ? mutationAuthNew.data.fieldErrors : {};

  return (
    <>
      <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
        <Stack>
          <LogoText />

          <Title order={2}>{t("createYourAccount")}</Title>

          <Text c={"dimmed"}>{t("enterCredentials")}</Text>

          <form
            onSubmit={(e) => {
              e.preventDefault();

              if (mutationAuthNew.isPending) {
                return;
              }

              // The API only sees a derived key, so the password rules are checked here.
              if (!evaluatePassword(password).accepted) {
                setPolicyError(true);
                return;
              }

              const formData = new FormData(e.currentTarget);

              mutationAuthNew.mutate({
                username: formData.get("username") as string,
                email: formData.get("email") as string,
                password,
              });
            }}
          >
            <FocusTrap>
              <Fieldset variant="unstyled">
                <Stack>
                  <TextInput
                    onChange={() => {
                      mutationAuthNew.reset();
                    }}
                    name="username"
                    autoComplete="username"
                    disabled={mutationAuthNew.isPending}
                    ref={focusOnMount}
                    placeholder={t("usernamePlaceholder")}
                    aria-label={t("username")}
                    leftSectionPointerEvents="none"
                    leftSection={<IconUser size={"1rem"} />}
                    withAsterisk
                    error={fieldErrors.username}
                    styles={{
                      error: {
                        whiteSpace: "pre-wrap",
                      },
                    }}
                  />

                  <TextInput
                    onChange={() => {
                      mutationAuthNew.reset();
                    }}
                    name="email"
                    autoComplete="email"
                    disabled={mutationAuthNew.isPending}
                    placeholder={t("emailPlaceholder")}
                    aria-label={t("email")}
                    leftSectionPointerEvents="none"
                    leftSection={<IconMail size={"1rem"} />}
                    type="email"
                    withAsterisk
                    error={fieldErrors.email}
                    styles={{
                      error: {
                        whiteSpace: "pre-wrap",
                      },
                    }}
                  />

                  <Stack gap="xs">
                    <PasswordInput
                      value={password}
                      onChange={(event) => {
                        setPassword(event.currentTarget.value);
                        setPolicyError(false);
                        mutationAuthNew.reset();
                      }}
                      name="password"
                      autoComplete="new-password"
                      disabled={mutationAuthNew.isPending}
                      placeholder={t("passwordPlaceholder")}
                      aria-label={t("password")}
                      leftSectionPointerEvents="none"
                      leftSection={<IconLock size={"1rem"} />}
                      withAsterisk
                      error={
                        policyError
                          ? t("passwordPolicy", { min: MIN_PASSWORD_LENGTH })
                          : fieldErrors.password
                      }
                      styles={{
                        error: {
                          whiteSpace: "pre-wrap",
                        },
                      }}
                    />

                    <PasswordStrengthMeter
                      password={password}
                      translations={strengthTranslations}
                    />
                  </Stack>

                  {phase === "securing" ? (
                    <Text component="output" display="block" size="xs" c="dimmed" ta="center">
                      {t("securingPassword")}
                    </Text>
                  ) : null}

                  <Group justify="space-between">
                    <Anchor
                      c={mutationAuthNew.isPending ? "dimmed" : undefined}
                      size="sm"
                      component={Link}
                      to={getAuthPath("/auth")}
                      onClick={(e) => {
                        if (mutationAuthNew.isPending) {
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
                      loading={mutationAuthNew.isPending}
                      disabled={mutationAuthNew.isPending}
                      type="submit"
                    >
                      {t("createAccount")}
                    </Button>
                  </Group>
                </Stack>
              </Fieldset>
            </FocusTrap>
          </form>
        </Stack>
      </Paper>
    </>
  );
}
