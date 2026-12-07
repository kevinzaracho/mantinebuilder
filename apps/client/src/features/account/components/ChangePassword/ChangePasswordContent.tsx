import { Button, PasswordInput, Stack, Switch, Text } from "@mantine/core";
import { useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconCheck } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { apiPost } from "@lib/api";
import { evaluatePassword, derivePasswordSetup } from "@mantinebuilder/shared/auth";
import { PasswordStrengthMeter } from "@mantinebuilder/shared/components";
import { AccountErrorAlert } from "../AccountErrorAlert";
import { deriveCurrentPasswordKey } from "../../lib/account-password";
import { usePasswordStrengthLabels } from "../../lib/use-password-strength-labels";

interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  revokeOtherSessions: boolean;
}

export function ChangePasswordContent() {
  const { t } = useTranslation("account");
  const { querySessionUser } = useQuerySessionUser();
  const strengthLabels = usePasswordStrengthLabels();

  const form = useForm<ChangePasswordFormValues>({
    mode: "controlled",
    initialValues: {
      currentPassword: "",
      newPassword: "",
      revokeOtherSessions: false,
    },
    validate: {
      currentPassword: (value) => (value.length > 0 ? null : t("passwordRequired")),
      newPassword: (value) => (evaluatePassword(value).accepted ? null : t("passwordPolicy")),
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: ChangePasswordFormValues) => {
      // The current password is proven with the salt from prelogin; the new one gets a fresh salt.
      const currentPasswordKey = await deriveCurrentPasswordKey(
        querySessionUser.data?.email,
        values.currentPassword,
      );
      const next = await derivePasswordSetup(values.newPassword);

      await apiPost("/auth/change-password", {
        currentPasswordKey,
        newPasswordKey: next.passwordKey,
        newPasswordSalt: next.passwordSalt,
        newPasswordIterations: next.passwordIterations,
        revokeOtherSessions: values.revokeOtherSessions,
      });
    },
    onSuccess: () => {
      notifications.show({
        title: t("passwordChanged"),
        message: t("passwordChangedMessage"),
        color: "green",
        icon: <IconCheck size={16} />,
      });
      modals.close("change-password");
    },
  });

  const handleSubmit = form.onSubmit((values) => {
    mutation.mutate(values);
  });

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <PasswordInput
          label={t("currentPassword")}
          placeholder={t("currentPasswordPlaceholder")}
          required
          withAsterisk
          key={form.key("currentPassword")}
          {...form.getInputProps("currentPassword")}
        />

        <PasswordInput
          label={t("newPassword")}
          placeholder={t("newPasswordPlaceholder")}
          description={t("passwordPolicy")}
          required
          withAsterisk
          key={form.key("newPassword")}
          {...form.getInputProps("newPassword")}
        />

        <PasswordStrengthMeter password={form.values.newPassword} translations={strengthLabels} />

        <Switch
          label={t("signOutFromOtherDevices")}
          description={t("signOutFromOtherDevicesDescription")}
          key={form.key("revokeOtherSessions")}
          {...form.getInputProps("revokeOtherSessions", { type: "checkbox" })}
        />

        {mutation.isPending && (
          <Text size="sm" c="dimmed">
            {t("securingPassword")}
          </Text>
        )}

        {mutation.isError && <AccountErrorAlert error={mutation.error} />}

        <Button type="submit" loading={mutation.isPending} fullWidth>
          {t("changePassword")}
        </Button>
      </Stack>
    </form>
  );
}
