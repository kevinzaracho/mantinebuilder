import {
  Alert,
  Anchor,
  Button,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconLock, IconShieldLock } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAdminSetupStatus } from "@/hooks/useAdminSetupStatus";
import { signInAdmin, type AdminSignInOutcome, type SubmitPhase } from "./lib/admin-password-flows";

/**
 * Admin login page
 */
export function AdminLogin() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: setupStatus, isLoading: statusLoading } = useAdminSetupStatus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<SubmitPhase>("idle");

  const loginMutation = useMutation({
    mutationKey: ["admin", "login"],
    mutationFn: async (): Promise<AdminSignInOutcome> => {
      const outcome = await signInAdmin({ email, password }, setPhase);

      if (outcome.status === "signed-in") {
        void queryClient.invalidateQueries({ queryKey: ["admin", "auth-check"] });
        void queryClient.invalidateQueries({ queryKey: ["admin", "session"] });
        void navigate("/");
      } else if (outcome.status === "email-not-verified") {
        // The setup never finished: go back to the verification code screen.
        void navigate(`/setup/confirm?email=${encodeURIComponent(email.trim())}`);
      }
      return outcome;
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Login failed",
        message: error.message || "Invalid credentials.",
        color: "red",
      });
    },
    onSettled: () => {
      setPhase("idle");
    },
  });

  // If no admin exists, redirect to setup
  if (!statusLoading && setupStatus && !setupStatus.adminExists) {
    void navigate("/setup");
    return null;
  }

  const legacyAccount = loginMutation.data?.status === "password-reset-required";

  return (
    <Paper p="xl" radius="md" withBorder>
      <Stack>
        <Stack gap={4} ta="center">
          <IconLock size={48} style={{ margin: "0 auto" }} color="var(--mantine-color-blue-6)" />
          <Title order={2}>Admin Login</Title>
          <Text size="sm" c="dimmed">
            Sign in to the administration panel.
          </Text>
        </Stack>

        {legacyAccount ? (
          <Alert
            color="yellow"
            icon={<IconShieldLock size={16} />}
            title="Password reset required"
            data-testid="legacy-password-alert"
          >
            <Stack gap="xs">
              <Text size="sm">
                We upgraded how passwords are protected. This account needs a new password before it
                can sign in. We will email you a code to set it.
              </Text>
              <Button
                component={Link}
                to={`/forgot-password?email=${encodeURIComponent(email.trim())}`}
                size="xs"
                variant="light"
                color="yellow"
              >
                Email me a reset code
              </Button>
            </Stack>
          </Alert>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (loginMutation.isPending) {
              return;
            }
            loginMutation.mutate();
          }}
        >
          <Stack>
            <TextInput
              label="Email"
              placeholder="admin@example.com"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.currentTarget.value);
                loginMutation.reset();
              }}
              disabled={loginMutation.isPending}
            />
            <PasswordInput
              label="Password"
              placeholder="Your password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.currentTarget.value);
                loginMutation.reset();
              }}
              disabled={loginMutation.isPending}
            />
            {phase === "securing" ? (
              <Text component="output" display="block" size="xs" c="dimmed" ta="center">
                Securing your password…
              </Text>
            ) : null}
            <Button type="submit" fullWidth loading={loginMutation.isPending}>
              Sign In
            </Button>
          </Stack>
        </form>

        <Text ta="center" size="sm">
          <Anchor component={Link} to="/forgot-password">
            Forgot password?
          </Anchor>
        </Text>
      </Stack>
    </Paper>
  );
}
