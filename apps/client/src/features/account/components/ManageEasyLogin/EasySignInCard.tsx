import { Avatar, Badge, Divider, Group, Paper, Stack, Text, Tooltip } from "@mantine/core";
import { IconDeviceDesktop } from "@tabler/icons-react";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { EasySignInRemoveButton } from "./EasySignInRemoveButton";
import type { EasySignInSession } from "@shared/types";

const UA_IMAGE_BASE_URL = "https://uaparser.dev/images";

export function EasySignInCard({ easySignIn }: { easySignIn: EasySignInSession }) {
  const { t } = useTranslation("account");
  const browserIcon = useUaImage("browser", easySignIn.browser);
  const osIcon = useUaImage("os", easySignIn.os);

  const formattedCreatedAt = useMemo(
    () => dayjs(easySignIn.createdAt).format("LLL"),
    [easySignIn.createdAt],
  );
  const formattedExpiresAt = useMemo(
    () => dayjs().to(easySignIn.expiresAt),
    [easySignIn.expiresAt],
  );

  const emailsSharedLabel = useMemo(() => {
    if (!easySignIn.shareWithEmailsCount) {
      return t("onlyYou");
    }

    return t("members", { count: easySignIn.shareWithEmailsCount });
  }, [easySignIn.shareWithEmailsCount, t]);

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
                <Group>
                  <Text fw={600}>{easySignIn.browser}</Text>

                  <Badge size="xs" variant="transparent">
                    {emailsSharedLabel}
                  </Badge>
                </Group>

                <Text size="sm" c="dimmed">
                  {easySignIn.deviceModel} / {easySignIn.os}
                </Text>
              </Stack>

              {easySignIn.thisDevice ? (
                <Badge size="xs" variant="filled">
                  {t("thisDevice")}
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
                {t("created")}
              </Text>

              <Tooltip label={easySignIn.createdAt} openDelay={500}>
                <Text size="xs" fw={500}>
                  {formattedCreatedAt}
                </Text>
              </Tooltip>
            </Stack>

            <Stack gap={0}>
              <Text size="xs" fw={500} c="dimmed">
                {t("expires")}
              </Text>

              <Tooltip label={easySignIn.expiresAt} openDelay={500}>
                <Text size="xs" fw={500}>
                  {formattedExpiresAt}
                </Text>
              </Tooltip>
            </Stack>
          </Group>

          <EasySignInRemoveButton easySignIn={easySignIn} />
        </Group>
      </Stack>
    </Paper>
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
