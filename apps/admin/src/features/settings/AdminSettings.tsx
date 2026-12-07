import { evaluatePassword } from "@mantinebuilder/shared/auth";
import { PasswordStrengthMeter } from "@mantinebuilder/shared/components";
import { Alert, Anchor, Button, Card, PasswordInput, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconShieldLock } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { useAdminSession } from "@/hooks/useAdminSession";
import {
  changeAdminPasswordWithCurrent,
  type AdminChangePasswordOutcome,
  type SubmitPhase,
} from "@features/auth/lib/admin-password-flows";
import {
  PASSWORD_POLICY_MESSAGE,
  PASSWORD_STRENGTH_TRANSLATIONS,
} from "@features/auth/passwordStrengthTranslations";

/**
 * Admin settings page - change password
 */
export function AdminSettings() {
  const { data: session } = useAdminSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [policyError, setPolicyError] = useState(false);
  const [phase, setPhase] = useState<SubmitPhase>("idle");

  const changeMutation = useMutation({
    mutationKey: ["admin", "change-password"],
    mutationFn: async (): Promise<AdminChangePasswordOutcome> => {
      // The button is disabled until the session (and so the email) is known.
      const outcome = await changeAdminPasswordWithCurrent(
        { email: session?.email ?? "", currentPassword, newPassword },
        setPhase,
      );

      if (outcome.status === "changed") {
        notifications.show({
          title: "Password updated",
          message: "Your password has been changed successfully.",
          color: "green",
        });
        setCurrentPassword("");
        setNewPassword("");
      }
      return outcome;
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Error",
        message: error.message || "Could not change password.",
        color: "red",
      });
    },
    onSettled: () => {
      setPhase("idle");
    },
  });

  const legacyAccount = changeMutation.data?.status === "password-reset-required";

  return (
    <Stack>
      <Title order={2}>Settings</Title>

      <Card withBorder p="md" radius="md" maw={500}>
        <Stack>
          <Stack gap={2}>
            <Title order={4}>Account</Title>
            {session && (
              <Text size="sm" c="dimmed">
                Signed in as <b>{session.username}</b> ({session.email})
              </Text>
            )}
          </Stack>

          <Title order={5}>Change Password</Title>

          {legacyAccount ? (
            <Alert
              color="yellow"
              icon={<IconShieldLock size={16} />}
              title="Password reset required"
              data-testid="legacy-password-alert"
            >
              <Stack gap="xs">
                <Text size="sm">
                  We upgraded how passwords are protected, so the current password cannot be checked
                  here. Reset it with a code we email you, then sign in again.
                </Text>
                <Anchor
                  component={Link}
                  to={`/forgot-password?email=${encodeURIComponent(session?.email ?? "")}`}
                  size="sm"
                >
                  Email me a reset code
                </Anchor>
              </Stack>
            </Alert>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (changeMutation.isPending || !session) {
                return;
              }
              // The API only sees a derived key, so the password rules are checked here.
              if (!evaluatePassword(newPassword).accepted) {
                setPolicyError(true);
                return;
              }
              changeMutation.mutate();
            }}
          >
            <Stack>
              <PasswordInput
                label="Current Password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.currentTarget.value);
                  changeMutation.reset();
                }}
                disabled={changeMutation.isPending}
              />
              <Stack gap="xs">
                <PasswordInput
                  label="New Password"
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.currentTarget.value);
                    setPolicyError(false);
                  }}
                  disabled={changeMutation.isPending}
                  error={policyError ? PASSWORD_POLICY_MESSAGE : undefined}
                />
                <PasswordStrengthMeter
                  password={newPassword}
                  translations={PASSWORD_STRENGTH_TRANSLATIONS}
                />
              </Stack>
              {phase === "securing" ? (
                <Text component="output" display="block" size="xs" c="dimmed">
                  Securing your password…
                </Text>
              ) : null}
              <Button
                type="submit"
                loading={changeMutation.isPending}
                disabled={!session}
                w="fit-content"
              >
                Update Password
              </Button>
            </Stack>
          </form>
        </Stack>
      </Card>
    </Stack>
  );
}
