import { useState } from "react";
import { Button, PasswordInput, Stack, TextInput, Text, PinInput, Group } from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconCheck, IconMail } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import {
  ChangeEmailConfirmSchema,
  EmailSchema,
  type ChangeEmailConfirmData,
} from "@shared/schemas";
import { apiPost, apiPatch } from "@lib/api";
import { AccountErrorAlert } from "../AccountErrorAlert";
import { deriveCurrentPasswordKey } from "../../lib/account-password";

const ChangeEmailFormSchema = z.object({
  newEmail: EmailSchema,
  password: z.string().min(1),
});

type ChangeEmailFormValues = z.infer<typeof ChangeEmailFormSchema>;

export function ChangeEmailContent() {
  const { t } = useTranslation("account");
  const queryClient = useQueryClient();
  const { querySessionUser } = useQuerySessionUser();
  const [step, setStep] = useState<"request" | "confirm">("request");
  const [newEmail, setNewEmail] = useState("");

  const requestForm = useForm<ChangeEmailFormValues>({
    mode: "uncontrolled",
    initialValues: {
      newEmail: "",
      password: "",
    },
    validate: schemaResolver(ChangeEmailFormSchema, { sync: true }),
  });

  const confirmForm = useForm<ChangeEmailConfirmData>({
    mode: "uncontrolled",
    initialValues: {
      code: "",
    },
    validate: schemaResolver(ChangeEmailConfirmSchema, { sync: true }),
  });

  const requestMutation = useMutation({
    mutationFn: async (values: ChangeEmailFormValues) => {
      const passwordKey = await deriveCurrentPasswordKey(
        querySessionUser.data?.email,
        values.password,
      );
      await apiPost("/auth/change-email", { newEmail: values.newEmail, passwordKey });
      return values.newEmail;
    },
    onSuccess: (sentTo) => {
      setNewEmail(sentTo);
      setStep("confirm");
      notifications.show({
        title: t("verificationCodeSent"),
        message: t("verificationCodeSentMessage"),
        color: "blue",
        icon: <IconMail size={16} />,
      });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async (data: ChangeEmailConfirmData) => {
      return apiPatch("/auth/change-email", data);
    },
    onSuccess: () => {
      notifications.show({
        title: t("emailChanged"),
        message: t("emailChangedMessage"),
        color: "green",
        icon: <IconCheck size={16} />,
      });
      void queryClient.invalidateQueries({ queryKey: ["session-user"] });
      modals.close("change-email");
    },
    onError: (error: Error) => {
      confirmForm.setErrors({ code: error.message || t("invalidCode") });
    },
  });

  const handleRequestSubmit = requestForm.onSubmit((values) => {
    requestMutation.mutate(values);
  });

  const handleConfirmSubmit = confirmForm.onSubmit((values) => {
    confirmMutation.mutate(values);
  });

  if (step === "confirm") {
    return (
      <form onSubmit={handleConfirmSubmit}>
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            {t("verificationCodeSentTo", { email: newEmail })}
          </Text>

          <Group justify="center">
            <PinInput
              length={6}
              type="number"
              oneTimeCode
              key={confirmForm.key("code")}
              {...confirmForm.getInputProps("code")}
            />
          </Group>

          {confirmMutation.isError && <AccountErrorAlert error={confirmMutation.error} />}

          <Button type="submit" loading={confirmMutation.isPending} fullWidth>
            {t("verifyAndChangeEmail")}
          </Button>

          <Button variant="subtle" onClick={() => setStep("request")}>
            {t("useDifferentEmail")}
          </Button>
        </Stack>
      </form>
    );
  }

  return (
    <form onSubmit={handleRequestSubmit}>
      <Stack gap="md">
        <TextInput
          label={t("newEmail")}
          placeholder={t("newEmailPlaceholder")}
          type="email"
          required
          withAsterisk
          key={requestForm.key("newEmail")}
          {...requestForm.getInputProps("newEmail")}
        />

        <PasswordInput
          label={t("password")}
          placeholder={t("passwordPlaceholder")}
          description={t("confirmWithPassword")}
          required
          withAsterisk
          key={requestForm.key("password")}
          {...requestForm.getInputProps("password")}
        />

        {requestMutation.isPending && (
          <Text size="sm" c="dimmed">
            {t("securingPassword")}
          </Text>
        )}

        {requestMutation.isError && <AccountErrorAlert error={requestMutation.error} />}

        <Button type="submit" loading={requestMutation.isPending} fullWidth>
          {t("sendVerificationCode")}
        </Button>
      </Stack>
    </form>
  );
}
