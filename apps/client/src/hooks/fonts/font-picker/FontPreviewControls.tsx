/**
 * Font Preview Controls - Text input and size slider
 */

import { Group, TextInput, Slider, Text, ActionIcon, Tooltip, Stack } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_PREVIEW_TEXT,
  DEFAULT_PREVIEW_SIZE,
  MIN_PREVIEW_SIZE,
  MAX_PREVIEW_SIZE,
} from "./types";

interface FontPreviewControlsProps {
  previewText: string;
  previewSize: number;
  onPreviewTextChange: (text: string) => void;
  onPreviewSizeChange: (size: number) => void;
}

export function FontPreviewControls({
  previewText,
  previewSize,
  onPreviewTextChange,
  onPreviewSizeChange,
}: FontPreviewControlsProps) {
  const { t } = useTranslation("editor");

  const handleResetText = () => {
    onPreviewTextChange(DEFAULT_PREVIEW_TEXT);
  };

  const handleResetSize = () => {
    onPreviewSizeChange(DEFAULT_PREVIEW_SIZE);
  };

  return (
    <Stack gap="xs">
      <Group gap="xs" wrap="nowrap">
        <TextInput
          value={previewText}
          onChange={(e) => onPreviewTextChange(e.currentTarget.value)}
          placeholder={t("previewText")}
          size="xs"
          style={{ flex: 1 }}
        />
        <Tooltip label={t("resetPreviewText")}>
          <ActionIcon
            variant="subtle"
            size="sm"
            onClick={handleResetText}
            disabled={previewText === DEFAULT_PREVIEW_TEXT}
            aria-label={t("resetPreviewText")}
          >
            <IconRefresh size="0.875rem" />
          </ActionIcon>
        </Tooltip>
      </Group>

      <Group gap="xs" wrap="nowrap" align="center">
        <Text size="xs" c="dimmed" w={30}>
          {previewSize}px
        </Text>
        <Slider
          value={previewSize}
          onChange={onPreviewSizeChange}
          min={MIN_PREVIEW_SIZE}
          max={MAX_PREVIEW_SIZE}
          step={1}
          size="xs"
          style={{ flex: 1 }}
          label={(value) => `${value}px`}
        />
        <Tooltip label={t("resetPreviewSize")}>
          <ActionIcon
            variant="subtle"
            size="sm"
            onClick={handleResetSize}
            disabled={previewSize === DEFAULT_PREVIEW_SIZE}
            aria-label={t("resetPreviewSize")}
          >
            <IconRefresh size="0.875rem" />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Stack>
  );
}
