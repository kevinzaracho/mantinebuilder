import { evaluatePassword } from "@mantinebuilder/shared/auth";
import { PasswordStrengthMeter } from "@mantinebuilder/shared/components";
import { Alert, Button, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertCircle, IconShieldCheck } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useAdminSetupStatus } from "@/hooks/useAdminSetupStatus";
import {
  PASSWORD_POLICY_MESSAGE,
  PASSWORD_STRENGTH_TRANSLATIONS,
} from "./passwordStrengthTranslations";
import { setupAdmin, type AdminSetupOutcome, type SubmitPhase } from "./lib/admin-password-flows";

/**
 * First-run admin setup page — creates the initial admin account
 */
export function AdminSetup() {
  const navigate = useNavigate();
  const { data: setupStatus, isLoading: statusLoading } = useAdminSetupStatus();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [policyError, setPolicyError] = useState(false);
  const [phase, setPhase] = useState<SubmitPhase>("idle");

  const setupMutation = useMutation({
    mutationKey: ["admin", "setup"],
    mutationFn: async (): Promise<AdminSetupOutcome> => {
      const outcome = await setupAdmin({ username, email, password }, setPhase);

      if (outcome.status === "created") {
        notifications.show({
          title: "Account created",
          message: "Check your email for the verification code.",
          color: "green",
        });
        void navigate(`/setup/confirm?email=${encodeURIComponent(email.trim())}`);
        return outcome;
      }

      // Rejected without a field to blame (server error, setup already done): say why.
      if (Object.keys(outcome.fieldErrors).length === 0) {
        notifications.show({
          title: "Setup failed",
          message: outcome.message ?? "Could not create admin account.",
          color: "red",
        });
      }
      return outcome;
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Setup failed",
        message: error.message || "Could not create admin account.",
        color: "red",
      });
    },
    onSettled: () => {
      setPhase("idle");
    },
  });

  const fieldErrors =
    setupMutation.data?.status === "rejected" ? setupMutation.data.fieldErrors : {};

  // If admin already exists, show message and redirect to login
  if (setupStatus?.adminExists) {
    return (
      <Paper p="xl" radius="md" withBorder>
        <Stack>
          <Alert icon={<IconAlertCircle size={16} />} color="yellow" title="Admin already exists">
            An admin account has already been configured. Please sign in.
          </Alert>
          <Button onClick={() => navigate("/login")} fullWidth>
            Go to Login
          </Button>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper p="xl" radius="md" withBorder>
      <Stack>
        <Stack gap={4} ta="center">
          <IconShieldCheck
            size={48}
            style={{ margin: "0 auto" }}
            color="var(--mantine-color-blue-6)"
          />
          <Title order={2}>Admin Setup</Title>
          <Text size="sm" c="dimmed">
            Create the first administrator account for your platform.
          </Text>
        </Stack>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (setupMutation.isPending) {
              return;
            }
            // The API only sees a derived key, so the password rules are checked here.
            if (!evaluatePassword(password).accepted) {
              setPolicyError(true);
              return;
            }
            setupMutation.mutate();
          }}
        >
          <Stack>
            <TextInput
              label="Username"
              placeholder="admin"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => {
                setUsername(e.currentTarget.value);
                setupMutation.reset();
              }}
              disabled={setupMutation.isPending}
              error={fieldErrors.username}
            />
            <TextInput
              label="Email"
              placeholder="admin@example.com"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.currentTarget.value);
                setupMutation.reset();
              }}
              disabled={setupMutation.isPending}
              error={fieldErrors.email}
            />
            <Stack gap="xs">
              <PasswordInput
                label="Password"
                placeholder="Strong password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.currentTarget.value);
                  setPolicyError(false);
                  setupMutation.reset();
                }}
                disabled={setupMutation.isPending}
                error={policyError ? PASSWORD_POLICY_MESSAGE : fieldErrors.password}
              />
              <PasswordStrengthMeter
                password={password}
                translations={PASSWORD_STRENGTH_TRANSLATIONS}
              />
            </Stack>
            {phase === "securing" ? (
              <Text component="output" display="block" size="xs" c="dimmed" ta="center">
                Securing your password…
              </Text>
            ) : null}
            <Button
              type="submit"
              fullWidth
              loading={setupMutation.isPending}
              disabled={statusLoading}
            >
              Create Admin Account
            </Button>
          </Stack>
        </form>
      </Stack>
    </Paper>
  );
}
