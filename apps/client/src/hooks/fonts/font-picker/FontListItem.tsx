/**
 * Font List Item - Individual font item with preview
 */

import { Box, Group, Text, Badge, UnstyledButton, Skeleton } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { TypeFontFromList } from "../types";
import { useFontsourceById } from "../use-fontsource-by-id";
import { useInjectFontsourceSubset } from "../use-inject-fontsource-subset";

interface FontListItemProps {
  font: TypeFontFromList;
  isSelected: boolean;
  isApplied: boolean;
  previewText: string;
  previewSize: number;
  onClick: () => void;
}

// Map API categories to display labels
const CATEGORY_LABELS: Record<string, string> = {
  serif: "Serif",
  "sans-serif": "Sans",
  display: "Display",
  handwriting: "Script",
  monospace: "Mono",
};

export function FontListItem({
  font,
  isSelected,
  isApplied,
  previewText,
  previewSize,
  onClick,
}: FontListItemProps) {
  const { t } = useTranslation("editor");
  const queryFont = useFontsourceById(font.id);

  // Inject font CSS when data is available
  useInjectFontsourceSubset(queryFont.data, "latin");

  const fontFamily = queryFont.data?.family
    ? `'${queryFont.data.family}', ${queryFont.data.category}`
    : undefined;

  const categoryLabel = CATEGORY_LABELS[font.category] ?? font.category;

  return (
    <UnstyledButton
      onClick={onClick}
      w="100%"
      px="xs"
      py={6}
      style={(theme) => ({
        borderRadius: theme.radius.sm,
        backgroundColor: isSelected ? `var(--mantine-primary-color-light)` : undefined,
        "&:hover": {
          backgroundColor: isSelected ? undefined : theme.colors.gray[0],
        },
      })}
    >
      <Skeleton visible={queryFont.isPending} radius="sm">
        <Box>
          {/* Header row: Font name + category badge + indicators */}
          <Group justify="space-between" wrap="nowrap" mb={4}>
            <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
              {isSelected && (
                <IconCheck
                  size="0.875rem"
                  style={{ color: "var(--mantine-primary-color-filled)" }}
                />
              )}
              <Text
                size="sm"
                fw={isSelected ? 600 : 500}
                ff={fontFamily}
                c={isSelected ? "var(--mantine-primary-color-filled)" : undefined}
                truncate
              >
                {font.family}
              </Text>
              {isApplied && !isSelected && (
                <Badge size="xs" variant="light" color="gray">
                  {t("current")}
                </Badge>
              )}
            </Group>
            <Badge size="xs" variant="outline" color="gray">
              {categoryLabel}
            </Badge>
          </Group>

          {/* Preview text */}
          <Text size={`${previewSize}px`} lh={1.3} ff={fontFamily} c="dimmed" truncate>
            {previewText}
          </Text>
        </Box>
      </Skeleton>
    </UnstyledButton>
  );
}
