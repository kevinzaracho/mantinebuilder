import { Button, PasswordInput, Stack, TextInput, Text, Alert } from "@mantine/core";
import { useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { apiPost } from "@lib/api";
import { AccountErrorAlert } from "../AccountErrorAlert";
import { AUTH_APP_URL } from "@lib/app-urls";
import { deriveCurrentPasswordKey } from "../../lib/account-password";

interface DeleteAccountFormValues {
  password: string;
  confirmText: string;
}

export function DeleteAccountContent() {
  const { t } = useTranslation("account");
  const { querySessionUser } = useQuerySessionUser();

  const form = useForm<DeleteAccountFormValues>({
    mode: "uncontrolled",
    initialValues: {
      password: "",
      confirmText: "",
    },
    validate: {
      password: (value) => (value.length > 0 ? null : t("passwordRequired")),
      confirmText: (value) => (value === "DELETE" ? null : t("typeDeleteRequired")),
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: DeleteAccountFormValues) => {
      const passwordKey = await deriveCurrentPasswordKey(
        querySessionUser.data?.email,
        values.password,
      );
      await apiPost("/auth/delete-account", { passwordKey, confirmText: "DELETE" });
    },
    onSuccess: () => {
      notifications.show({
        title: t("accountDeleted"),
        message: t("accountDeletedMessage"),
        color: "red",
        icon: <IconTrash size={16} />,
      });
      modals.close("delete-account");
      // The account is gone and its session was revoked: leave for the auth app.
      window.location.href = AUTH_APP_URL;
    },
  });

  const handleSubmit = form.onSubmit((values) => {
    mutation.mutate(values);
  });

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <Alert icon={<IconAlertTriangle size={16} />} color="red" variant="light">
          <Text size="sm" fw={500}>
            {t("deleteAccountWarning")}
          </Text>
          <Text size="xs" c="dimmed" mt={4}>
            {t("deleteAccountWarningMessage")}
          </Text>
        </Alert>

        <PasswordInput
          label={t("password")}
          placeholder={t("passwordPlaceholder")}
          description={t("confirmWithPassword")}
          required
          withAsterisk
          key={form.key("password")}
          {...form.getInputProps("password")}
        />

        <TextInput
          label={t("typeDeleteToConfirm")}
          placeholder="DELETE"
          description={t("typeDeleteDescription")}
          required
          withAsterisk
          key={form.key("confirmText")}
          {...form.getInputProps("confirmText")}
        />

        {mutation.isPending && (
          <Text size="sm" c="dimmed">
            {t("securingPassword")}
          </Text>
        )}

        {mutation.isError && <AccountErrorAlert error={mutation.error} />}

        <Button
          type="submit"
          loading={mutation.isPending}
          fullWidth
          color="red"
          leftSection={<IconTrash size={16} />}
        >
          {t("deleteAccountPermanently")}
        </Button>
      </Stack>
    </form>
  );
}
