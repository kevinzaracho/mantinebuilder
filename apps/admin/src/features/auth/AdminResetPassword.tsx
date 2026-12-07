import { evaluatePassword } from "@mantinebuilder/shared/auth";
import { PasswordStrengthMeter } from "@mantinebuilder/shared/components";
import { Anchor, Button, Paper, PasswordInput, PinInput, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconKeyOff } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  PASSWORD_POLICY_MESSAGE,
  PASSWORD_STRENGTH_TRANSLATIONS,
} from "./passwordStrengthTranslations";
import { resetAdminPasswordWithCode, type SubmitPhase } from "./lib/admin-password-flows";

/**
 * Admin reset password page - validates recovery code and sets new password
 */
export function AdminResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [policyError, setPolicyError] = useState(false);
  const [phase, setPhase] = useState<SubmitPhase>("idle");

  const resetMutation = useMutation({
    mutationKey: ["admin", "reset-password"],
    mutationFn: () => resetAdminPasswordWithCode({ email, code, password }, setPhase),
    onSuccess: () => {
      notifications.show({
        title: "Password reset",
        message: "Your password has been updated. Please sign in.",
        color: "green",
      });
      void navigate("/login");
    },
    onError: (error: Error) => {
      notifications.show({
        title: "Reset failed",
        message: error.message || "Invalid or expired code.",
        color: "red",
      });
    },
    onSettled: () => {
      setPhase("idle");
    },
  });

  if (!email) {
    void navigate("/forgot-password");
    return null;
  }

  return (
    <Paper p="xl" radius="md" withBorder>
      <Stack>
        <Stack gap={4} ta="center">
          <IconKeyOff
            size={48}
            style={{ margin: "0 auto" }}
            color="var(--mantine-color-orange-6)"
          />
          <Title order={2}>Reset Password</Title>
          <Text size="sm" c="dimmed">
            Enter the 6-digit code sent to <b>{email}</b> and your new password.
          </Text>
        </Stack>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (resetMutation.isPending) {
              return;
            }
            // The API only sees a derived key, so the password rules are checked here.
            if (!evaluatePassword(password).accepted) {
              setPolicyError(true);
              return;
            }
            resetMutation.mutate();
          }}
        >
          <Stack>
            <PinInput
              length={6}
              type="number"
              value={code}
              onChange={setCode}
              oneTimeCode
              style={{ justifyContent: "center" }}
              disabled={resetMutation.isPending}
            />
            <Stack gap="xs">
              <PasswordInput
                label="New Password"
                placeholder="Strong password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.currentTarget.value);
                  setPolicyError(false);
                }}
                disabled={resetMutation.isPending}
                error={policyError ? PASSWORD_POLICY_MESSAGE : undefined}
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
              loading={resetMutation.isPending}
              disabled={code.length !== 6}
            >
              Reset Password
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
