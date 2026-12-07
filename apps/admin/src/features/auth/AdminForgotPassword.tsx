import { Anchor, Button, Paper, Stack, Text, TextInput, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconMail } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { requestAdminRecovery } from "@lib/api/admin-auth-api";

/**
 * Admin forgot password page - sends recovery code via email
 */
export function AdminForgotPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Sign-in sends legacy accounts here with the email they already typed.
  const [email, setEmail] = useState(searchParams.get("email") ?? "");

  const forgotMutation = useMutation({
    mutationKey: ["admin", "forgot-password"],
    mutationFn: async () => {
      return requestAdminRecovery(email.trim());
    },
    onSuccess: () => {
      notifications.show({
        title: "Recovery code sent",
        message: "If the email exists, you will receive a recovery code.",
        color: "blue",
      });
      void navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`);
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Error",
        message: error.message || "Please try again.",
        color: "red",
      });
    },
  });

  return (
    <Paper p="xl" radius="md" withBorder>
      <Stack>
        <Stack gap={4} ta="center">
          <IconMail size={48} style={{ margin: "0 auto" }} color="var(--mantine-color-blue-6)" />
          <Title order={2}>Forgot Password</Title>
          <Text size="sm" c="dimmed">
            Enter your admin email to receive a recovery code.
          </Text>
        </Stack>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            forgotMutation.mutate();
          }}
        >
          <Stack>
            <TextInput
              label="Email"
              placeholder="admin@example.com"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              disabled={forgotMutation.isPending}
            />
            <Button type="submit" fullWidth loading={forgotMutation.isPending}>
              Send Recovery Code
            </Button>
          </Stack>
        </form>

        <Text ta="center" size="sm">
          <Anchor component={Link} to="/login">
            Back to Login
          </Anchor>
        </Text>
      </Stack>
    </Paper>
  );
}
