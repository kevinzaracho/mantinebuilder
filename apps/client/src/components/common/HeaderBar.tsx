/**
 * HeaderBar - Reusable header component
 *
 * A flexible header bar with:
 * - Back button (customizable icon, tooltip, and link)
 * - Title section (optional subtitle + main title with truncation)
 * - Actions section (any ReactNode children)
 */

import { type ReactNode } from "react";
import { Link } from "react-router";
import { ActionIcon, Box, Group, Skeleton, Tooltip } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import { TruncatedText } from "./TruncatedText";

export interface HeaderBarBackProps {
  /** Tooltip label for the back button */
  tooltip: string;
  /** Link destination */
  to: string;
  /** Custom icon (defaults to IconArrowLeft) */
  icon?: ReactNode;
}

export interface HeaderBarTitleProps {
  /** Main title text */
  text: string;
  /** Show skeleton loading state */
  loading?: boolean;
  /** Extra element to display next to the title (e.g., badge) */
  extra?: ReactNode;
}

export interface HeaderBarSubtitleProps {
  /** Subtitle text (dimmed, smaller) */
  text: string;
  /** Show skeleton loading state */
  loading?: boolean;
}

export interface HeaderBarProps {
  /** Back button configuration */
  back: HeaderBarBackProps;
  /** Main title configuration */
  title: HeaderBarTitleProps;
  /** Optional subtitle (displayed above title, dimmed) */
  subtitle?: HeaderBarSubtitleProps;
  /** Action buttons/elements to display on the right */
  children?: ReactNode;
}

export function HeaderBar({ back, title, subtitle, children }: HeaderBarProps) {
  return (
    <Group
      w="100%"
      display="grid"
      style={{ gridTemplateColumns: "auto 1fr auto", overflow: "hidden" }}
    >
      {/* Back button */}
      <Tooltip label={back.tooltip}>
        <ActionIcon
          component={Link}
          to={back.to}
          size="md"
          variant="subtle"
          aria-label={back.tooltip}
        >
          {back.icon ?? <IconArrowLeft size="1rem" />}
        </ActionIcon>
      </Tooltip>

      {/* Title section */}
      <Box style={{ overflow: "hidden", minWidth: 0 }}>
        {subtitle && (
          <Skeleton visible={subtitle.loading ?? false}>
            <TruncatedText c="dimmed" size="xs" fw={600}>
              {subtitle.text}
            </TruncatedText>
          </Skeleton>
        )}

        <Skeleton visible={title.loading ?? false}>
          <Group gap="xs" wrap="nowrap" style={{ overflow: "hidden" }}>
            <TruncatedText size="lg" fw={700}>
              {title.text}
            </TruncatedText>
            {title.extra}
          </Group>
        </Skeleton>
      </Box>

      {/* Actions */}
      {children && (
        <Group gap="xs" wrap="nowrap">
          {children}
        </Group>
      )}
    </Group>
  );
}
