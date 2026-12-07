import { apiBaseUrl } from "@mantinebuilder/shared/utils";
import { Alert, Button, Group, Paper, PinInput, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { IconAlertCircle, IconClipboard, IconAlertTriangle } from "@tabler/icons-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { LogoText } from "./components/LogoText";
import { useQueryAuthChecker } from "./hooks/useQueryAuthChecker";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { useGuestMode } from "./hooks/useGuestMode";
import { redirectTo } from "@lib/navigation";

interface VerificationStatusResponse {
  success?: boolean;
  error?: boolean;
  message?: string;
  emailSentCount?: number;
  maxAttempts?: number;
  remainingAttempts?: number;
  emailFailed?: boolean;
  resendBlocked?: boolean;
  canResend?: boolean;
  cooldownMs?: number;
  cooldownMinutes?: number;
  codeExpired?: boolean;
}

interface ResendCodeResponse {
  success?: boolean;
  error?: boolean;
  code?: string;
  message?: string;
  remainingAttempts?: number;
  remainingMs?: number;
  remainingMinutes?: number;
}

export function AuthNewConfirm() {
  const { t } = useTranslation("auth");
  const [searchParams] = useSearchParams();
  const { getRedirectUrl, getAuthPath } = useAuthRedirect();
  const email = searchParams.get("email");

  const { queryAuthChecker } = useQueryAuthChecker();
  const { disableGuestMode } = useGuestMode();

  const navigate = useNavigate();
  const [pin, setPin] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Query verification status
  const verificationStatusQuery = useQuery({
    queryKey: ["verification-status", email],
    queryFn: async (): Promise<VerificationStatusResponse> => {
      if (!email) throw new Error("Email is required");

      const response = await fetch(
        `${apiBaseUrl(import.meta.env.VITE_API_URL)}/auth/sign-up/verification-status?email=${encodeURIComponent(email)}`,
        { credentials: "include" },
      );

      const data = (await response.json()) as VerificationStatusResponse;

      // Set cooldown when we get cooldownMs from server
      if (data.cooldownMs && data.cooldownMs > 0) {
        setCooldownSeconds(Math.ceil(data.cooldownMs / 1000));
      }

      return data;
    },
    enabled: !!email,
    refetchInterval: cooldownSeconds > 0 ? false : 30000,
  });

  // Ref for refetch to avoid stale closure in interval
  const refetchRef = useRef(verificationStatusQuery.refetch);

  // Update ref in effect to avoid accessing refs during render
  useEffect(() => {
    refetchRef.current = verificationStatusQuery.refetch;
  }, [verificationStatusQuery.refetch]);

  // Track if countdown is active for effect dependency
  const isCountdownActive = cooldownSeconds > 0;

  // Countdown timer effect
  useEffect(() => {
    if (!isCountdownActive) return;

    const timer = setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          void refetchRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isCountdownActive]);

  const formatCooldown = useCallback((seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }, []);

  // Resend code mutation
  const resendCodeMutation = useMutation({
    mutationKey: ["resend-code", email],
    mutationFn: async (): Promise<ResendCodeResponse> => {
      const response = await fetch(
        apiBaseUrl(import.meta.env.VITE_API_URL) + "/auth/sign-up/resend-code",
        {
          body: JSON.stringify({ email }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
          credentials: "include",
        },
      );

      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setPin("");
        void verificationStatusQuery.refetch();

        notifications.show({
          color: "green",
          title: t("codeResent"),
          message: data.message ?? t("checkYourEmail"),
        });
      } else if (data.code === "COOLDOWN_ACTIVE" && data.remainingMs) {
        setCooldownSeconds(Math.ceil(data.remainingMs / 1000));
        notifications.show({
          color: "yellow",
          title: t("pleaseWait"),
          message: data.message,
        });
      } else if (data.code === "RESEND_BLOCKED" || data.code === "EMAIL_FAILED_MAX_ATTEMPTS") {
        void verificationStatusQuery.refetch();
        notifications.show({
          color: "red",
          title: t("cannotResendCode"),
          message: data.message,
        });
      } else {
        notifications.show({
          color: "red",
          title: t("failedToResendCode"),
          message: data.message ?? t("errorResendingCode"),
        });
      }
    },
    onError: () => {
      notifications.show({
        color: "red",
        title: t("error"),
        message: t("failedToResendVerificationCode"),
      });
    },
  });

  // Confirm code mutation
  const mutationAuthNew = useMutation({
    mutationKey: ["auth", "new", "confirm"],
    mutationFn: async (data: { email: string; code: string }) => {
      const query = new URLSearchParams({
        email: data.email,
        code: data.code,
      });

      const response = await fetch(
        apiBaseUrl(import.meta.env.VITE_API_URL) + "/auth/sign-up/confirm?" + query.toString(),
        {
          headers: {
            "Content-Type": "application/json",
          },
          method: "POST",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const json = (await response.json()) as {
          error: boolean;
          message: string;
        };

        notifications.hide("error-confirm-code");

        notifications.show({
          color: "red",
          id: "error-confirm-code",
          title: t("failedToConfirmCode"),
          message: json.message ?? t("invalidCode"),
        });

        throw new Error("Failed to confirm code");
      }

      // Disable guest mode now that user is registered and logged in
      disableGuestMode();
      void queryAuthChecker.refetch();
      // The editor lives on another origin: leave this app with a full page navigation.
      redirectTo(getRedirectUrl());
    },
  });

  const handlePasteButton = async () => {
    try {
      const text = await navigator.clipboard.readText();

      if (!Number.isNaN(Number(text)) && text.length === 6) {
        setPin(text);

        const data = {
          email: searchParams.get("email") as string,
          code: text,
        };

        void mutationAuthNew.mutateAsync(data);
      }
    } catch {
      notifications.hide("error-paste");

      notifications.show({
        color: "red",
        id: "error-paste",
        title: t("failedToReadClipboard"),
        message: t("clipboardAccessError"),
      });
    }
  };

  if (!searchParams.has("email")) {
    void navigate(getAuthPath("/auth/new"));
  }

  const status = verificationStatusQuery.data;
  const isBlocked = status?.resendBlocked;
  const canResend = status?.canResend && cooldownSeconds === 0;
  const remainingAttempts = status?.remainingAttempts ?? 0;
  const isLoading = mutationAuthNew.isPending || queryAuthChecker.isPending;

  return (
    <>
      <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
        <form
          onSubmit={(e) => {
            e.preventDefault();

            if (isLoading || isBlocked) {
              return;
            }

            const formData = new FormData(e.currentTarget);

            const data = {
              email: searchParams.get("email") as string,
              code: formData.get("pin") as string,
            };

            void mutationAuthNew.mutateAsync(data);
          }}
        >
          <Stack>
            <LogoText />

            <Title order={2}>{t("confirmYourEmail")}</Title>

            {isBlocked ? (
              <Alert
                icon={<IconAlertCircle size="1rem" />}
                title={t("verificationBlocked")}
                color="red"
              >
                {t("verificationBlockedMessage")}
              </Alert>
            ) : status?.emailFailed ? (
              <Alert
                icon={<IconAlertTriangle size="1rem" />}
                title={t("emailDeliveryFailed")}
                color="yellow"
              >
                {t("emailDeliveryFailedMessage")}
                {remainingAttempts > 0 && (
                  <Text size="sm" mt="xs">
                    {t("remainingAttempts", { count: remainingAttempts })}
                  </Text>
                )}
              </Alert>
            ) : (
              <Text c={"dimmed"}>{t("verifyEmailDescription")}</Text>
            )}

            {!isBlocked && (
              <>
                <PinInput
                  disabled={isLoading}
                  name={"pin"}
                  value={pin}
                  onChange={(val) => {
                    setPin(val);
                  }}
                  oneTimeCode
                  length={6}
                  type="number"
                />

                <Group justify="space-between">
                  <Button
                    disabled={!canResend || resendCodeMutation.isPending || isLoading}
                    loading={resendCodeMutation.isPending}
                    variant="subtle"
                    size="xs"
                    onClick={() => {
                      resendCodeMutation.mutate();
                    }}
                  >
                    {cooldownSeconds > 0
                      ? t("resendIn", { time: formatCooldown(cooldownSeconds) })
                      : t("resendCode")}
                  </Button>
                  <Button
                    disabled={isLoading}
                    variant="subtle"
                    leftSection={<IconClipboard size={"1rem"} />}
                    size="xs"
                    onClick={() => {
                      void handlePasteButton();
                    }}
                  >
                    {t("paste")}
                  </Button>
                </Group>

                {remainingAttempts > 0 && remainingAttempts < 3 && !isBlocked && (
                  <Text size="xs" c="dimmed" ta="center">
                    {t("resendAttemptsRemaining", { count: remainingAttempts })}
                  </Text>
                )}

                <Button type="submit" disabled={isLoading || isBlocked} loading={isLoading}>
                  {t("confirmCode")}
                </Button>
              </>
            )}
          </Stack>
        </form>
      </Paper>
    </>
  );
}
