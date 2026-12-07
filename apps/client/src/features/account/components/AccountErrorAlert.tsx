import { Alert, Anchor, Text } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { AUTH_APP_URL } from "@lib/app-urls";
import { isPasswordResetRequired } from "../lib/account-password";

/**
 * Shows a failed account action. Legacy accounts get an explanation and a link to the
 * reset-by-email flow in the auth app instead of the raw API message.
 */
export function AccountErrorAlert({ error }: { error: unknown }) {
  const { t } = useTranslation("account");

  if (isPasswordResetRequired(error)) {
    return (
      <Alert icon={<IconAlertCircle size={16} />} color="yellow" variant="light">
        <Text size="sm">{t("passwordResetRequired")}</Text>
        <Anchor href={`${AUTH_APP_URL}/forgot-password`} size="sm">
          {t("passwordResetLink")}
        </Anchor>
      </Alert>
    );
  }

  const message = error instanceof Error ? error.message : t("unexpectedError");
  return (
    <Alert icon={<IconAlertCircle size={16} />} color="red" variant="light">
      <Text size="sm">{message}</Text>
    </Alert>
  );
}
