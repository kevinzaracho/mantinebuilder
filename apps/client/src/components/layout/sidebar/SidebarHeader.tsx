/**
 * SidebarHeader - Universal header for the sidebar
 *
 * Contains:
 * - Menu button (ActionIcon with IconMenu2)
 * - Title section (optional dimmed subtitle + title)
 * - Avatar button (opens Configuration modal)
 */

import {
  ActionIcon,
  Avatar,
  Box,
  Group,
  Indicator,
  Loader,
  Skeleton,
  Stack,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconUserQuestion } from "@tabler/icons-react";
import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { useQuerySessionUser } from "./useQuerySessionUser";
import { ConfigurationModal } from "./ConfigurationModal";
import { ConnectionStatusIndicator } from "./ConnectionStatusIndicator";
import { OperationsIndicators } from "./OperationsIndicators";
import { UpdateIndicator } from "./UpdateIndicator";
import { TruncatedText } from "@components/common/TruncatedText";

export interface SidebarHeaderProps {
  /** Optional dimmed subtitle text (e.g., "home of [username]", "project name") */
  subtitle?: string;
  /** Main title text */
  title: string;
  /** Show loading skeleton for title */
  titleLoading?: boolean;
  /** Show loading skeleton for subtitle */
  subtitleLoading?: boolean;
  /** Menu content to render */
  menu: ReactNode;
  /** Optional actions to render between title and avatar */
  actions?: ReactNode;
}

export function SidebarHeader({
  subtitle,
  title,
  titleLoading,
  subtitleLoading,
  menu,
  actions,
}: SidebarHeaderProps) {
  const { t } = useTranslation("sidebar");
  const { querySessionUser } = useQuerySessionUser();
  const { isGuestMode, isAuthenticated } = useGuestMode();
  const [configOpened, { open: openConfig, close: closeConfig }] = useDisclosure(false);

  // Determine indicator color based on auth state
  const indicatorColor = isAuthenticated ? "green" : isGuestMode ? "orange" : "gray";

  return (
    <>
      <Group
        component="header"
        p="sm"
        justify="space-between"
        align="center"
        wrap="nowrap"
        gap="xs"
        style={{ overflow: "hidden" }}
      >
        {/* Menu button */}
        {menu}

        {/* Title section - takes remaining space */}
        <Box style={{ flex: 1, overflow: "hidden", minWidth: 0 }}>
          <Stack gap={0}>
            {subtitle !== undefined && (
              <Skeleton visible={subtitleLoading ?? false} height={16}>
                <TruncatedText size="xs" fw={500} c="dimmed">
                  {subtitle}
                </TruncatedText>
              </Skeleton>
            )}
            <Skeleton visible={titleLoading ?? false} height={20}>
              <TruncatedText>{title}</TruncatedText>
            </Skeleton>
          </Stack>
        </Box>

        {/* Custom actions */}
        {actions}

        {/* Indicators + Avatar - never shrinks */}
        <Group wrap="nowrap" gap="xs" style={{ flexShrink: 0 }}>
          <ConnectionStatusIndicator />
          <OperationsIndicators />
          <UpdateIndicator />

          {/* Avatar button - opens Configuration modal */}
          <Tooltip label={isGuestMode ? t("guestModeTitle") : t("configuration")} position="bottom">
            <ActionIcon
              w={32}
              h={32}
              variant="transparent"
              radius="100%"
              aria-label={isGuestMode ? t("guestModeTitle") : t("configuration")}
              onClick={openConfig}
            >
              <Indicator color={indicatorColor} withBorder>
                <Box w={32} h={32}>
                  {querySessionUser.isPending ? (
                    <Avatar variant="default" size={32}>
                      <Loader size="xs" />
                    </Avatar>
                  ) : querySessionUser.data?.avatarUrl ? (
                    <Avatar size={32} src={querySessionUser.data.avatarUrl} />
                  ) : querySessionUser.data?.username ? (
                    <Avatar
                      variant="gradient"
                      size={32}
                      name={querySessionUser.data.username}
                      color="initials"
                    />
                  ) : (
                    <Avatar variant="light" color="orange" size={32}>
                      <IconUserQuestion size="1rem" />
                    </Avatar>
                  )}
                </Box>
              </Indicator>
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      {/* Configuration Modal */}
      <ConfigurationModal opened={configOpened} onClose={closeConfig} onOpen={openConfig} />
    </>
  );
}
