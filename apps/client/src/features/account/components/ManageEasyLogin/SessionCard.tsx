import {
  Avatar,
  Badge,
  Button,
  Divider,
  Group,
  Paper,
  Popover,
  PopoverDropdown,
  PopoverTarget,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { IconDeviceDesktop, IconX } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ActiveSession } from "@shared/types";
import { useQueryDevices } from "./useQueryDevices";
import { apiPost } from "@lib/api";

const UA_IMAGE_BASE_URL = "https://uaparser.dev/images";

export function SessionCard({ session }: { session: ActiveSession }) {
  const { t } = useTranslation("account");
  const browserIcon = useUaImage("browser", session.browser);
  const osIcon = useUaImage("os", session.os);

  const formattedCreatedAt = useMemo(
    () => dayjs(session.createdAt).format("LLL"),
    [session.createdAt],
  );
  const formattedExpiresAt = useMemo(() => dayjs().to(session.expiresAt), [session.expiresAt]);

  return (
    <Paper withBorder p={"md"}>
      <Stack gap={0}>
        <Group justify="space-between" align="flex-start" gap="sm">
          <Group gap="md" align="center">
            <Avatar
              radius="md"
              size={16 * 2}
              src={browserIcon ?? osIcon ?? undefined}
              variant="light"
            >
              <IconDeviceDesktop size={"1.25rem"} stroke={1.4} />
            </Avatar>

            <Stack gap={"0.25rem"}>
              <Stack gap={0}>
                <Text fw={600}>{session.browser}</Text>

                <Text size="sm" c="dimmed">
                  {session.deviceModel} / {session.os}
                </Text>
              </Stack>

              {session.thisDevice ? (
                <Badge size="xs" variant="filled" color="green">
                  {t("currentSession")}
                </Badge>
              ) : null}
            </Stack>
          </Group>
        </Group>

        <Divider my={"md"} />

        <Group justify="space-between" align="center">
          <Group gap={"md"} align="flex-start" wrap="wrap">
            <Stack gap={0}>
              <Text size="xs" fw={500} c="dimmed">
                {t("signedIn")}
              </Text>

              <Tooltip label={session.createdAt} openDelay={500}>
                <Text size="xs" fw={500}>
                  {formattedCreatedAt}
                </Text>
              </Tooltip>
            </Stack>

            <Stack gap={0}>
              <Text size="xs" fw={500} c="dimmed">
                {t("expires")}
              </Text>

              <Tooltip label={session.expiresAt} openDelay={500}>
                <Text size="xs" fw={500}>
                  {formattedExpiresAt}
                </Text>
              </Tooltip>
            </Stack>
          </Group>

          {!session.thisDevice && <SessionRevokeButton session={session} />}
        </Group>
      </Stack>
    </Paper>
  );
}

function SessionRevokeButton({ session }: { session: ActiveSession }) {
  const { t } = useTranslation("account");
  const { queryDevices } = useQueryDevices();

  const mutationRevokeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      await apiPost("/auth/sessions/revoke", { sessionId });
      await queryDevices.refetch();
    },
  });

  return (
    <Popover width={200} position="bottom" withArrow shadow="md">
      <PopoverTarget>
        <Button
          size="xs"
          variant="light"
          color="red"
          leftSection={<IconX size={14} />}
          loading={mutationRevokeSession.isPending}
        >
          {t("revoke")}
        </Button>
      </PopoverTarget>

      <PopoverDropdown>
        <Stack gap="xs">
          <Text size="sm">{t("revokeConfirmMessage")}</Text>

          <Group justify="flex-end" gap="xs">
            <Button
              size="xs"
              variant="light"
              color="red"
              onClick={() => mutationRevokeSession.mutate(session.id)}
              loading={mutationRevokeSession.isPending}
            >
              {t("revoke")}
            </Button>
          </Group>
        </Stack>
      </PopoverDropdown>
    </Popover>
  );
}

function useUaImage(type: "browser" | "os", value?: string | null) {
  const imageUrl = useMemo(() => createUaImageUrl(type, value), [type, value]);
  return useRemoteImage(imageUrl);
}

function createUaImageUrl(type: "browser" | "os", value?: string | null) {
  if (!value) {
    return null;
  }

  const normalized = value.trim();

  if (!normalized || normalized.toLowerCase().startsWith("unknown")) {
    return null;
  }

  const slug = normalized
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  if (!slug) {
    return null;
  }

  const folder = type === "browser" ? "browsers" : "os";
  return `${UA_IMAGE_BASE_URL}/${folder}/${slug}.png`;
}

const scheduleMicrotask: (cb: () => void) => void =
  typeof queueMicrotask === "function" ? queueMicrotask : (cb) => Promise.resolve().then(cb);

function useRemoteImage(url: string | null) {
  const [src, setSrc] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const resetImage = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSrc(null);
  }, []);

  useEffect(() => {
    if (!url) {
      let cancelled = false;
      scheduleMicrotask(() => {
        if (!cancelled) {
          resetImage();
        }
      });

      return () => {
        cancelled = true;
      };
    }

    const controller = new AbortController();
    let cancelled = false;

    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Icon not found");
        }
        return response.blob();
      })
      .then((blob) => {
        if (cancelled) {
          return;
        }

        const objectUrl = URL.createObjectURL(blob);

        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }

        objectUrlRef.current = objectUrl;
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted && !cancelled) {
          resetImage();
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [resetImage, url]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  return src;
}
