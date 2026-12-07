import { useState } from "react";
import { ActionIcon, Button, Group, Paper, Text, ThemeIcon } from "@mantine/core";
import { IconDeviceFloppy, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { AUTH_APP_URL } from "@lib/app-urls";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";

const DISMISSED_KEY = "mantinebuilder:guest-notice-dismissed";

/** Reads and writes the dismissal. Storage can be blocked, so every access is guarded. */
export function readGuestNoticeDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === "true";
  } catch {
    return false;
  }
}

function rememberGuestNoticeDismissed(): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, "true");
  } catch {
    // Without storage the notice simply shows again next time.
  }
}

/**
 * The one calm notice about local data, shown to guests on the start page. It can be dismissed
 * for good; everything else (create dialogs, banners) stays quiet about it.
 */
export function GuestNotice() {
  const { t } = useTranslation(["sidebar", "auth"]);
  const { isGuestMode, isAuthenticated } = useGuestMode();
  const [dismissed, setDismissed] = useState(readGuestNoticeDismissed);

  if (!isGuestMode || isAuthenticated || dismissed) return null;

  return (
    <Paper
      component="section"
      withBorder
      radius="md"
      p="md"
      aria-label={t("sidebar:guestModeTitle")}
    >
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
        <Group align="flex-start" wrap="nowrap" gap="md" style={{ minWidth: 0 }}>
          <ThemeIcon variant="light" color="blue" size="lg" radius="md" aria-hidden>
            <IconDeviceFloppy size={18} />
          </ThemeIcon>
          <div style={{ minWidth: 0 }}>
            <Text fw={600} size="sm">
              {t("sidebar:guestWarningShort")}
            </Text>
            <Text size="sm" c="dimmed">
              {t("sidebar:guestModeDescription")}. {t("sidebar:guestWarning")}.
            </Text>
            <Group gap="xs" mt="sm">
              <Button component="a" href={AUTH_APP_URL} size="xs" variant="light">
                {t("auth:login")}
              </Button>
              <Button component="a" href={`${AUTH_APP_URL}/auth/new`} size="xs" variant="subtle">
                {t("auth:createAccount")}
              </Button>
            </Group>
          </div>
        </Group>

        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label={t("sidebar:dismissGuestNotice")}
          onClick={() => {
            rememberGuestNoticeDismissed();
            setDismissed(true);
          }}
        >
          <IconX size={16} aria-hidden />
        </ActionIcon>
      </Group>
    </Paper>
  );
}
