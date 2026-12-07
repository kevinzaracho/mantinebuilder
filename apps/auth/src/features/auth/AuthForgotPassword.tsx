import {
  Alert,
  Anchor,
  Button,
  Fieldset,
  FocusTrap,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import { IconArrowLeft, IconCheck, IconUser } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { LogoText } from "./components/LogoText";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { requestPasswordRecovery } from "@lib/api/auth-api";
import { getErrorMessage } from "@lib/api/api-errors";
import { focusOnMount } from "@mantinebuilder/shared/utils";

export function AuthForgotPassword() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const [emailSent, setEmailSent] = useState(false);
  const [sentToEmail, setSentToEmail] = useState("");
  const { getAuthPath } = useAuthRedirect();
  const [searchParams] = useSearchParams();
  // Sign-in sends legacy accounts here with the identifier they already typed.
  const prefilledIdentifier = searchParams.get("identifier") ?? "";

  const mutationForgotPassword = useMutation({
    mutationKey: ["auth", "forgot-password"],
    mutationFn: async (data: { identifier: string }) => {
      await new Promise((r) => setTimeout(r, 1000));

      return requestPasswordRecovery(data.identifier.trim());
    },
    onSuccess: (_data, variables) => {
      setEmailSent(true);
      setSentToEmail(variables.identifier.trim());
    },
    onError: (error) => {
      notifications.show({
        id: "forgot-password-error",
        color: "red",
        title: "Error",
        message: getErrorMessage(error),
        autoClose: 5000,
      });
    },
  });

  if (emailSent) {
    return (
      <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
        <Stack gap={"lg"}>
          <LogoText />

          <Alert icon={<IconCheck size="1rem" />} title={t("resetEmailSent")} color="green">
            {t("recoveryCodeSentTo")}{" "}
            <Text span fw={700}>
              {sentToEmail}
            </Text>
            . {t("enterCodeToReset")}
          </Alert>

          <Group justify="space-between">
            <Anchor size="sm" component={Link} to={getAuthPath("/auth")}>
              <Group gap={"xs"}>
                <IconArrowLeft size={"1rem"} />
                <Text inherit>{t("backToLogin")}</Text>
              </Group>
            </Anchor>

            <Button
              onClick={() => {
                void navigate(
                  getAuthPath(`/auth/reset-password?identifier=${encodeURIComponent(sentToEmail)}`),
                );
              }}
            >
              {t("enterCode")}
            </Button>
          </Group>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
      <Stack gap={"lg"}>
        <LogoText />

        <Stack gap={"xs"}>
          <Title order={2}>{t("forgotPassword")}</Title>

          <Text c={"dimmed"}>{t("resetPasswordDescription")}</Text>
        </Stack>

        <form
          onSubmit={(e) => {
            e.preventDefault();

            if (mutationForgotPassword.isPending) {
              return;
            }

            const formData = new FormData(e.currentTarget);
            const identifier = formData.get("identifier") as string;

            void mutationForgotPassword.mutateAsync({ identifier });
          }}
        >
          <FocusTrap>
            <Fieldset variant="unstyled">
              <Stack gap={"xl"}>
                <TextInput
                  name="identifier"
                  autoComplete="username"
                  defaultValue={prefilledIdentifier}
                  disabled={mutationForgotPassword.isPending}
                  ref={focusOnMount}
                  placeholder={t("emailOrUsernamePlaceholder")}
                  aria-label={t("emailOrUsername")}
                  leftSectionPointerEvents="none"
                  leftSection={<IconUser size={"1rem"} />}
                  type="text"
                  withAsterisk
                />

                <Group justify="space-between">
                  <Anchor
                    c={mutationForgotPassword.isPending ? "dimmed" : undefined}
                    size="sm"
                    component={Link}
                    to={getAuthPath("/auth/login")}
                    onClick={(e) => {
                      if (mutationForgotPassword.isPending) {
                        e.preventDefault();
                      }
                    }}
                  >
                    <Group gap={"xs"}>
                      <IconArrowLeft size={"1rem"} />
                      <Text inherit>{t("backToLogin")}</Text>
                    </Group>
                  </Anchor>

                  <Button
                    loading={mutationForgotPassword.isPending}
                    disabled={mutationForgotPassword.isPending}
                    type="submit"
                  >
                    {t("sendResetLink")}
                  </Button>
                </Group>
              </Stack>
            </Fieldset>
          </FocusTrap>
        </form>
      </Stack>
    </Paper>
  );
}
