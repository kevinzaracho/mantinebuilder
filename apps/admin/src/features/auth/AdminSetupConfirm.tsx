import { Button, Paper, PinInput, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconMailCheck } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { apiPost } from "@lib/api/api-client";
import { confirmAdminSetup } from "@lib/api/admin-auth-api";

/**
 * Email verification page for admin setup flow
 */
export function AdminSetupConfirm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [code, setCode] = useState("");

  const confirmMutation = useMutation({
    mutationKey: ["admin", "setup-confirm"],
    mutationFn: async () => {
      return confirmAdminSetup({ email, code });
    },
    onSuccess: () => {
      notifications.show({
        title: "Email verified",
        message: "Your admin account is ready. Please sign in.",
        color: "green",
      });
      void navigate("/login");
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Verification failed",
        message: error.message || "Invalid or expired code.",
        color: "red",
      });
    },
  });

  const resendMutation = useMutation({
    mutationKey: ["admin", "resend-code"],
    mutationFn: async () => {
      return apiPost<{ success: boolean }>("/admin/auth/setup", {
        email,
        resend: true,
      });
    },
    onSuccess: () => {
      notifications.show({
        title: "Code resent",
        message: "Check your email for a new verification code.",
        color: "blue",
      });
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Could not resend the code",
        message: error.message || "Please try again.",
        color: "red",
      });
    },
  });

  if (!email) {
    void navigate("/setup");
    return null;
  }

  return (
    <Paper p="xl" radius="md" withBorder>
      <Stack ta="center">
        <IconMailCheck
          size={48}
          style={{ margin: "0 auto" }}
          color="var(--mantine-color-green-6)"
        />
        <Title order={2}>Verify Email</Title>
        <Text size="sm" c="dimmed">
          Enter the 6-digit code sent to <b>{email}</b>
        </Text>

        <PinInput
          length={6}
          type="number"
          value={code}
          onChange={setCode}
          oneTimeCode
          style={{ justifyContent: "center" }}
          disabled={confirmMutation.isPending}
        />

        <Button
          fullWidth
          onClick={() => confirmMutation.mutate()}
          loading={confirmMutation.isPending}
          disabled={code.length !== 6}
        >
          Verify
        </Button>

        <Button
          variant="subtle"
          size="xs"
          onClick={() => resendMutation.mutate()}
          loading={resendMutation.isPending}
        >
          Resend code
        </Button>
      </Stack>
    </Paper>
  );
}
