import { evaluatePassword, MIN_PASSWORD_LENGTH } from "@mantinebuilder/shared/auth";
import { PasswordStrengthMeter } from "@mantinebuilder/shared/components";
import {
  Alert,
  Anchor,
  Button,
  Fieldset,
  FocusTrap,
  Group,
  Paper,
  PasswordInput,
  PinInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import { IconArrowLeft, IconCheck, IconLock, IconUser } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { LogoText } from "./components/LogoText";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { usePasswordStrengthTranslations } from "./hooks/usePasswordStrengthTranslations";
import {
  resetPasswordWithCode,
  type ResetPasswordInput,
  type SubmitPhase,
} from "./lib/password-flows";
import { getErrorMessage } from "@lib/api/api-errors";

interface ResetFieldErrors {
  password?: string;
  confirmPassword?: string;
}

export function AuthResetPassword() {
  const { t } = useTranslation("auth");
  const [searchParams] = useSearchParams();
  const { getAuthPath } = useAuthRedirect();
  const strengthTranslations = usePasswordStrengthTranslations();
  const identifierFromParams = searchParams.get("identifier") ?? "";

  const [identifier, setIdentifier] = useState(identifierFromParams);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [phase, setPhase] = useState<SubmitPhase>("idle");
  const [passwordReset, setPasswordReset] = useState(false);

  const mutationResetPassword = useMutation({
    mutationKey: ["auth", "reset-password"],
    // The variables hold the typed password: drop them with the screen, not after 5 minutes.
    gcTime: 0,
    mutationFn: (data: ResetPasswordInput) => resetPasswordWithCode(data, setPhase),
    onSuccess: () => {
      setPasswordReset(true);
    },
    onError: (error) => {
      notifications.show({
        id: "reset-password-error",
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

  if (passwordReset) {
    return (
      <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
        <Stack gap={"lg"}>
          <LogoText />

          <Alert icon={<IconCheck size="1rem" />} title={t("passwordResetSuccess")} color="green">
            {t("passwordResetSuccessMessage")}
          </Alert>

          <Anchor size="sm" component={Link} to={getAuthPath("/auth/login")}>
            <Group gap={"xs"}>
              <IconArrowLeft size={"1rem"} />
              <Text inherit>{t("goToLogin")}</Text>
            </Group>
          </Anchor>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
      <Stack gap={"lg"}>
        <LogoText />

        <Stack gap={"xs"}>
          <Title order={2}>{t("resetPassword")}</Title>

          <Text c={"dimmed"}>{t("enterCodeAndNewPassword")}</Text>
        </Stack>

        <form
          onSubmit={(e) => {
            e.preventDefault();

            if (mutationResetPassword.isPending) {
              return;
            }

            // The API only sees a derived key, so the password rules are checked here.
            const errors: ResetFieldErrors = {};
            if (!evaluatePassword(password).accepted) {
              errors.password = t("passwordPolicy", { min: MIN_PASSWORD_LENGTH });
            } else if (password !== confirmPassword) {
              errors.confirmPassword = t("passwordsDoNotMatch");
            }
            setFieldErrors(errors);
            if (errors.password || errors.confirmPassword) {
              return;
            }

            mutationResetPassword.mutate({ identifier, code, password });
          }}
        >
          <FocusTrap>
            <Fieldset variant="unstyled">
              <Stack gap={"xl"}>
                <Stack>
                  <TextInput
                    value={identifier}
                    onChange={(e) => setIdentifier(e.currentTarget.value)}
                    autoComplete="username"
                    disabled={mutationResetPassword.isPending}
                    placeholder={t("emailOrUsernamePlaceholder")}
                    leftSectionPointerEvents="none"
                    leftSection={<IconUser size={"1rem"} />}
                    type="text"
                    withAsterisk
                    label={t("emailOrUsername")}
                  />

                  <Stack gap="xs">
                    <Text size="sm" fw={500}>
                      {t("verificationCode")}{" "}
                      <Text span c="red">
                        *
                      </Text>
                    </Text>
                    <PinInput
                      length={6}
                      value={code}
                      onChange={setCode}
                      disabled={mutationResetPassword.isPending}
                      type="number"
                      oneTimeCode
                      aria-label={t("verificationCode")}
                    />
                  </Stack>

                  <Stack gap="xs">
                    <PasswordInput
                      name="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.currentTarget.value);
                        setFieldErrors({});
                      }}
                      disabled={mutationResetPassword.isPending}
                      placeholder={t("newPasswordPlaceholder")}
                      leftSectionPointerEvents="none"
                      leftSection={<IconLock size={"1rem"} />}
                      withAsterisk
                      label={t("newPassword")}
                      error={fieldErrors.password}
                    />

                    <PasswordStrengthMeter
                      password={password}
                      translations={strengthTranslations}
                    />
                  </Stack>

                  <PasswordInput
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.currentTarget.value);
                      setFieldErrors({});
                    }}
                    disabled={mutationResetPassword.isPending}
                    placeholder={t("confirmPasswordPlaceholder")}
                    leftSectionPointerEvents="none"
                    leftSection={<IconLock size={"1rem"} />}
                    withAsterisk
                    label={t("confirmPassword")}
                    error={fieldErrors.confirmPassword}
                  />
                </Stack>

                <Stack gap="xs">
                  {phase === "securing" ? (
                    <Text component="output" display="block" size="xs" c="dimmed" ta="center">
                      {t("securingPassword")}
                    </Text>
                  ) : null}

                  <Group justify="space-between">
                    <Anchor
                      c={mutationResetPassword.isPending ? "dimmed" : undefined}
                      size="sm"
                      component={Link}
                      to={getAuthPath("/auth/forgot-password")}
                      onClick={(e) => {
                        if (mutationResetPassword.isPending) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <Group gap={"xs"}>
                        <IconArrowLeft size={"1rem"} />
                        <Text inherit>{t("requestNewCode")}</Text>
                      </Group>
                    </Anchor>

                    <Button
                      loading={mutationResetPassword.isPending}
                      disabled={mutationResetPassword.isPending || code.length !== 6}
                      type="submit"
                    >
                      {t("resetPassword")}
                    </Button>
                  </Group>
                </Stack>
              </Stack>
            </Fieldset>
          </FocusTrap>
        </form>
      </Stack>
    </Paper>
  );
}
