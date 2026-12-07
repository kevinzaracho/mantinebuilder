/**
 * Generic History Panel Component
 *
 * A reusable component for displaying entity history (pages, themes, etc.)
 * with the ability to preview and restore previous versions.
 */

import {
  ActionIcon,
  Avatar,
  Box,
  Button,
  Drawer,
  Group,
  Loader,
  ScrollArea,
  Stack,
  Text,
  Timeline,
  Title,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconHistory, IconRestore, IconClockHour4, IconUser } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/es";
import type { UseQueryResult, UseMutationResult } from "@tanstack/react-query";

// Setup dayjs plugins
dayjs.extend(relativeTime);

/**
 * Base interface for history entries
 */
export interface BaseHistoryEntry {
  id: string;
  changeType: string;
  description?: string | null;
  createdAt: string;
  user?: {
    username: string;
    avatarUrl?: string | null;
  } | null;
}

/**
 * Configuration for the generic history panel
 */
export interface HistoryPanelConfig<TEntry extends BaseHistoryEntry, TRestoreParams> {
  /** The entity ID (pageId, themeId, etc.) */
  entityId: string;
  /** The field name for the entity ID in restore params */
  entityIdField: string;
  /** Query hook result for fetching history */
  useQuery: (entityId: string) => UseQueryResult<{ history: TEntry[] }>;
  /** Mutation hook result for restoring history */
  useRestoreMutation: () => UseMutationResult<unknown, Error, TRestoreParams>;
  /** Function to create restore params from entry */
  createRestoreParams: (entityId: string, historyId: string) => TRestoreParams;
}

interface GenericHistoryPanelContentProps<TEntry extends BaseHistoryEntry, TRestoreParams> {
  config: HistoryPanelConfig<TEntry, TRestoreParams>;
  onRestored?: () => void;
  onClose: () => void;
  canClose: boolean;
}

/**
 * Inner content component - only rendered when drawer is open
 */
function GenericHistoryPanelContent<TEntry extends BaseHistoryEntry, TRestoreParams>({
  config,
  onRestored,
  onClose,
  canClose,
}: GenericHistoryPanelContentProps<TEntry, TRestoreParams>) {
  const { t, i18n } = useTranslation("editor");

  const { data, isLoading, error, refetch } = config.useQuery(config.entityId);
  const restoreMutation = config.useRestoreMutation();

  // Use instance-level locale to avoid mutating global dayjs state
  const localizedDayjs = (date: string) => dayjs(date).locale(i18n.language);

  const isRestoring = restoreMutation.isPending;

  const handleRestore = (entry: TEntry) => {
    modals.openConfirmModal({
      title: t("restoreVersion"),
      children: <Text size="sm">{t("restoreConfirm")}</Text>,
      labels: { confirm: t("restoreVersion"), cancel: t("cancel") },
      confirmProps: { color: "blue" },
      onConfirm: async () => {
        try {
          await restoreMutation.mutateAsync(config.createRestoreParams(config.entityId, entry.id));
          notifications.show({
            title: t("restored"),
            message: t("restoredMessage"),
            color: "green",
          });
          void refetch();
          onRestored?.();
          if (canClose) {
            onClose();
          }
        } catch (error) {
          notifications.show({
            title: t("error"),
            message: error instanceof Error ? error.message : t("restoreFailed"),
            color: "red",
          });
        }
      },
    });
  };

  const getChangeTypeLabel = (changeType: string) => {
    const labels: Record<string, string> = {
      create: t("changeTypes.create"),
      update: t("changeTypes.update"),
      restore: t("changeTypes.restore"),
      import: t("changeTypes.import"),
    };
    return labels[changeType] || changeType;
  };

  const formatDate = (dateString: string) => {
    const date = localizedDayjs(dateString);
    const now = dayjs();

    if (date.isSame(now, "day")) {
      return `${t("today")} ${date.format("HH:mm")}`;
    } else if (date.isSame(now.subtract(1, "day"), "day")) {
      return `${t("yesterday")} ${date.format("HH:mm")}`;
    } else {
      return date.format("DD/MM/YYYY HH:mm");
    }
  };

  if (isLoading) {
    return (
      <Box py="xl" ta="center">
        <Loader size="sm" />
      </Box>
    );
  }

  if (error) {
    return (
      <Text c="red" size="sm" ta="center" py="xl">
        {t("errorLoadingHistory")}
      </Text>
    );
  }

  if (!data?.history?.length) {
    return (
      <Stack align="center" py="xl" gap="xs">
        <IconClockHour4 size="3rem" stroke={1.5} opacity={0.5} />
        <Text c="dimmed" size="sm" ta="center">
          {t("noHistory")}
        </Text>
        <Text c="dimmed" size="xs" ta="center">
          {t("noHistoryMessage")}
        </Text>
      </Stack>
    );
  }

  return (
    <Timeline active={-1} bulletSize={24} lineWidth={2}>
      {data.history.map((entry, index) => (
        <Timeline.Item
          key={entry.id}
          bullet={
            entry.user?.avatarUrl ? (
              <Avatar size={24} radius="xl" src={entry.user.avatarUrl} />
            ) : (
              <Avatar size={24} radius="xl" color="blue">
                {entry.user?.username?.[0]?.toUpperCase() || <IconUser size="0.875rem" />}
              </Avatar>
            )
          }
          title={
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" fw={500} truncate>
                {entry.user?.username || t("unknownUser")}
              </Text>
              <Text size="xs" c="dimmed">
                {getChangeTypeLabel(entry.changeType)}
              </Text>
            </Group>
          }
        >
          <Group justify="space-between" align="flex-start" gap="xs">
            <Stack gap={2}>
              <Text size="xs" c="dimmed">
                {formatDate(entry.createdAt)}
              </Text>
              {entry.description && (
                <Text size="xs" c="dimmed" lineClamp={2}>
                  {entry.description}
                </Text>
              )}
            </Stack>

            {index > 0 && (
              <Tooltip label={t("restoreVersion")}>
                <Button
                  size="compact-xs"
                  variant="light"
                  leftSection={<IconRestore size="0.75rem" />}
                  onClick={() => handleRestore(entry)}
                  loading={isRestoring}
                  disabled={isRestoring}
                >
                  {t("restore")}
                </Button>
              </Tooltip>
            )}
          </Group>
        </Timeline.Item>
      ))}
    </Timeline>
  );
}

/**
 * Props for the GenericHistoryPanel component
 */
export interface GenericHistoryPanelProps<TEntry extends BaseHistoryEntry, TRestoreParams> {
  config: HistoryPanelConfig<TEntry, TRestoreParams>;
  onRestored?: () => void;
}

/**
 * Generic History Panel with drawer
 */
export function GenericHistoryPanel<TEntry extends BaseHistoryEntry, TRestoreParams>({
  config,
  onRestored,
}: GenericHistoryPanelProps<TEntry, TRestoreParams>) {
  const { t } = useTranslation("editor");
  const [opened, { open, close }] = useDisclosure(false);

  return (
    <>
      <Tooltip label={t("viewHistory")}>
        <ActionIcon size="md" variant="subtle" onClick={open} aria-label={t("viewHistory")}>
          <IconHistory size="1rem" />
        </ActionIcon>
      </Tooltip>

      <GenericHistoryDrawer
        opened={opened}
        onClose={close}
        config={config}
        onRestored={onRestored}
      />
    </>
  );
}

/**
 * Props for the GenericHistoryDrawer component
 */
export interface GenericHistoryDrawerProps<TEntry extends BaseHistoryEntry, TRestoreParams> {
  opened: boolean;
  onClose: () => void;
  config: HistoryPanelConfig<TEntry, TRestoreParams>;
  onRestored?: () => void;
}

/**
 * Separate drawer component that can be controlled externally
 */
export function GenericHistoryDrawer<TEntry extends BaseHistoryEntry, TRestoreParams>({
  opened,
  onClose,
  config,
  onRestored,
}: GenericHistoryDrawerProps<TEntry, TRestoreParams>) {
  const { t } = useTranslation("editor");

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      title={
        <Group gap="xs">
          <IconHistory size="1.25rem" />
          <Title order={4}>{t("history")}</Title>
        </Group>
      }
      position="right"
      size="md"
      padding="md"
    >
      <ScrollArea h="calc(100vh - 100px)" offsetScrollbars>
        {opened && (
          <GenericHistoryPanelContent
            config={config}
            onRestored={onRestored}
            onClose={onClose}
            canClose={true}
          />
        )}
      </ScrollArea>
    </Drawer>
  );
}
