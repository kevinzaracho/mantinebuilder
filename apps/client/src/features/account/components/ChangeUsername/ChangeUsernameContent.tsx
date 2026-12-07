import { Button, PasswordInput, Stack, TextInput, Text } from "@mantine/core";
import { useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconCheck } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { apiPost } from "@lib/api";
import { UsernameSchema } from "@shared/schemas";
import { AccountErrorAlert } from "../AccountErrorAlert";
import { deriveCurrentPasswordKey } from "../../lib/account-password";

interface ChangeUsernameFormValues {
  newUsername: string;
  password: string;
}

export function ChangeUsernameContent() {
  const { t } = useTranslation("account");
  const queryClient = useQueryClient();
  const { querySessionUser } = useQuerySessionUser();

  const form = useForm<ChangeUsernameFormValues>({
    mode: "uncontrolled",
    initialValues: {
      newUsername: "",
      password: "",
    },
    validate: {
      newUsername: (value) => {
        const parsed = UsernameSchema.safeParse(value);
        return parsed.success ? null : (parsed.error.issues[0]?.message ?? null);
      },
      password: (value) => (value.length > 0 ? null : t("passwordRequired")),
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: ChangeUsernameFormValues) => {
      const passwordKey = await deriveCurrentPasswordKey(
        querySessionUser.data?.email,
        values.password,
      );
      await apiPost("/auth/change-username", { newUsername: values.newUsername, passwordKey });
    },
    onSuccess: () => {
      notifications.show({
        title: t("usernameChanged"),
        message: t("usernameChangedMessage"),
        color: "green",
        icon: <IconCheck size={16} />,
      });
      void queryClient.invalidateQueries({ queryKey: ["session-user"] });
      modals.close("change-username");
    },
  });

  const handleSubmit = form.onSubmit((values) => {
    mutation.mutate(values);
  });

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <TextInput
          label={t("newUsername")}
          placeholder={t("newUsernamePlaceholder")}
          description={t("usernameRequirements")}
          required
          withAsterisk
          key={form.key("newUsername")}
          {...form.getInputProps("newUsername")}
        />

        <PasswordInput
          label={t("password")}
          placeholder={t("passwordPlaceholder")}
          description={t("confirmWithPassword")}
          required
          withAsterisk
          key={form.key("password")}
          {...form.getInputProps("password")}
        />

        {mutation.isPending && (
          <Text size="sm" c="dimmed">
            {t("securingPassword")}
          </Text>
        )}

        {mutation.isError && <AccountErrorAlert error={mutation.error} />}

        <Button type="submit" loading={mutation.isPending} fullWidth>
          {t("changeUsername")}
        </Button>
      </Stack>
    </form>
  );
}
