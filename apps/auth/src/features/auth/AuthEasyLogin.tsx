import {
  Alert,
  Avatar,
  Button,
  Center,
  FocusTrap,
  Paper,
  Progress,
  Stack,
  Title,
} from "@mantine/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { IconAlertCircle, IconLock } from "@tabler/icons-react";
import { LogoText } from "./components/LogoText";
import { useQueryAuthChecker } from "./hooks/useQueryAuthChecker";
import { useQueryEasdySignIn } from "./hooks/useQueryEasySignIn";
import { useGuestMode } from "./hooks/useGuestMode";
import { useAuthRedirect } from "./hooks/useAuthRedirect";
import { apiPost } from "@lib/api/api-client";
import { redirectTo } from "@lib/navigation";
import type {
  EasySignInAvailableResponse,
  EasySignInUnavailableReason,
} from "@mantinebuilder/shared";

interface EasySignInError {
  reason: EasySignInUnavailableReason;
  username?: string;
}

export function AuthEasyLogin() {
  const { t } = useTranslation("auth");
  const [searchParams] = useSearchParams();
  const redirectUrl = searchParams.get("redirect");
  const usernameParam = searchParams.get("username");
  const { getRedirectUrl } = useAuthRedirect();
  const queryClient = useQueryClient();
  const { disableGuestMode } = useGuestMode();

  // Track if we've already triggered the login to prevent double-execution
  const hasTriggeredLogin = useRef(false);

  const { queryEasySignIn } = useQueryEasdySignIn();
  const { queryAuthChecker } = useQueryAuthChecker();

  // Determine if user is available for easy sign-in
  const user = useMemo(() => {
    if (queryEasySignIn.isPending) {
      return undefined; // Still loading
    }

    const data = queryEasySignIn.data;

    if (!data) {
      return null;
    }

    // If easy sign-in is not available, check the reason
    if (!data.easySignInAvailable) {
      return null;
    }

    if (!usernameParam) {
      return null;
    }

    return (
      data.users?.find((user) => user.username.toLowerCase() === usernameParam.toLowerCase()) ??
      null
    );
  }, [queryEasySignIn.isPending, queryEasySignIn.data, usernameParam]);

  // Login mutation
  const loginMutation = useMutation({
    mutationKey: ["easy-sign-in-login", usernameParam],
    mutationFn: async (username: string) => {
      const response = await apiPost<EasySignInAvailableResponse>("/auth/check/easysignin/use", {
        username,
      });
      return response;
    },
    onSuccess: async (response) => {
      if (response.easySignInAvailable === false) {
        // Login failed - invalidate cache
        await queryClient.invalidateQueries({ queryKey: ["auth", "easy-sign-ins"] });
        return;
      }

      // Login successful - disable guest mode and refetch auth status
      disableGuestMode();
      await queryAuthChecker.refetch();
      // The editor lives on another origin: leave this app with a full page navigation.
      redirectTo(getRedirectUrl());
    },
  });

  // Derive the error state from query and mutation results
  const error: EasySignInError | null = useMemo(() => {
    // Check mutation error first
    if (loginMutation.isError) {
      return {
        reason: "error" as const,
        username: usernameParam ?? undefined,
      };
    }

    // Check if mutation returned unavailable response
    if (loginMutation.data && loginMutation.data.easySignInAvailable === false) {
      return {
        reason: loginMutation.data.reason ?? "error",
        username: usernameParam ?? undefined,
      };
    }

    // Still loading query data
    if (queryEasySignIn.isPending) {
      return null;
    }

    const data = queryEasySignIn.data;

    // Check for unavailable easy sign-in
    if (!data?.easySignInAvailable) {
      return {
        reason: data?.reason ?? "error",
        username: usernameParam ?? undefined,
      };
    }

    // Check if user is available
    if (user === null) {
      return {
        reason: "user_deleted" as const,
        username: usernameParam ?? undefined,
      };
    }

    return null;
  }, [
    queryEasySignIn.isPending,
    queryEasySignIn.data,
    user,
    usernameParam,
    loginMutation.isError,
    loginMutation.data,
  ]);

  // Derive the state from query/mutation status
  const state = useMemo(() => {
    if (error) return "error";
    if (loginMutation.isPending) return "logging-in";
    if (queryEasySignIn.isPending) return "loading";
    if (user) return "ready";
    return "loading";
  }, [error, loginMutation.isPending, queryEasySignIn.isPending, user]);

  // Trigger login when ready (using ref to prevent double execution)
  useEffect(() => {
    if (state === "ready" && user && !hasTriggeredLogin.current) {
      hasTriggeredLogin.current = true;
      loginMutation.mutate(user.username);
    }
  }, [state, user, loginMutation]);

  // Invalidate cache on error
  useEffect(() => {
    if (error && error.reason !== "user_deleted") {
      void queryClient.invalidateQueries({ queryKey: ["auth", "easy-sign-ins"] });
    }
  }, [error, queryClient]);

  // Build the login redirect URL with username pre-filled
  const getLoginUrl = () => {
    const params = new URLSearchParams();
    if (redirectUrl) {
      params.set("redirect", redirectUrl);
    }
    if (usernameParam) {
      params.set("identifier", usernameParam);
    }
    const queryString = params.toString();
    return `/auth/login${queryString ? `?${queryString}` : ""}`;
  };

  // Get error message based on reason
  const getErrorContent = () => {
    if (!error) return null;

    switch (error.reason) {
      case "token_expired":
        return {
          title: t("easySignInExpired"),
          message: t("easySignInExpiredMessage"),
        };
      case "user_deleted":
        return {
          title: t("easySignInUserNotFound"),
          message: t("easySignInUserNotFoundMessage"),
        };
      case "no_token":
      case "error":
      default:
        return {
          title: t("easySignInError"),
          message: t("easySignInErrorMessage"),
        };
    }
  };

  const errorContent = getErrorContent();

  return (
    <Paper p={{ base: "md", md: "xl" }} shadow="xl" w={320}>
      <FocusTrap>
        <Stack gap={"lg"}>
          <LogoText />

          {state === "error" && errorContent ? (
            <>
              <Alert
                icon={<IconAlertCircle size="1rem" />}
                title={errorContent.title}
                color="orange"
              >
                {errorContent.message}
              </Alert>

              <Button
                component={Link}
                to={getLoginUrl()}
                leftSection={<IconLock size="1rem" />}
                variant="filled"
              >
                {t("continueWithPassword")}
              </Button>
            </>
          ) : (
            <>
              <Title order={2}>{t("welcomeBack")}</Title>

              {user ? (
                <Center>
                  {!user.avatarUrl ? (
                    <Avatar
                      variant="gradient"
                      size={32 * 2}
                      name={user.username}
                      color="initials"
                    />
                  ) : (
                    <Avatar variant="gradient" size={32 * 2} src={user.avatarUrl} />
                  )}
                </Center>
              ) : null}

              <Progress value={100} animated />
            </>
          )}
        </Stack>
      </FocusTrap>
    </Paper>
  );
}
