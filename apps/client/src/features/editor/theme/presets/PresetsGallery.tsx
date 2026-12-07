/**
 * Presets tab: complete themes from `@mantinebuilder/templates`. Applying one replaces the theme in one
 * undoable step, after a confirmation.
 */

import { useState } from "react";
import {
  Badge,
  Box,
  Button,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import type { ThemeTemplate } from "@mantinebuilder/templates";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../hooks/useThemeEditorContext";
import {
  listPresets,
  PRESET_CATEGORIES,
  presetThemeData,
  type PresetCategory,
} from "../lib/theme-presets";

type CategoryFilter = "all" | PresetCategory;

export function PresetsGallery() {
  const { t } = useTranslation("themeEditor");
  const { readOnly, replaceTheme } = useThemeEditorContext();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const presets = listPresets(category === "all" ? undefined : category);

  const applyPreset = (template: ThemeTemplate) => {
    modals.openConfirmModal({
      title: t("presets.applyTitle", { name: template.name }),
      children: <Text size="sm">{t("presets.applyText")}</Text>,
      labels: { confirm: t("presets.apply"), cancel: t("editor:cancel") },
      onConfirm: () => {
        replaceTheme(presetThemeData(template));
        notifications.show({ message: t("presets.applied"), color: "teal" });
      },
    });
  };

  return (
    <Stack gap="md">
      <Stack gap={4}>
        <Title order={4}>{t("presets.title")}</Title>
        <Text size="sm" c="dimmed">
          {t("presets.text")}
        </Text>
      </Stack>

      <SegmentedControl
        aria-label={t("presets.title")}
        value={category}
        onChange={(value) => setCategory(value as CategoryFilter)}
        data={[
          { label: t("presets.all"), value: "all" },
          ...PRESET_CATEGORIES.map((value) => ({ label: t(`presets.category.${value}`), value })),
        ]}
      />

      {presets.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t("presets.noPresets")}
        </Text>
      ) : null}

      <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="md">
        {presets.map((template) => {
          const headingId = `preset-${template.id}-title`;
          return (
            <Paper
              key={template.id}
              component="article"
              withBorder
              radius="md"
              p="md"
              aria-labelledby={headingId}
            >
              <Stack gap="sm">
                <Group gap={4} aria-hidden>
                  {[
                    template.preview.primaryColor,
                    template.preview.backgroundColor,
                    template.preview.textColor,
                  ].map((color, index) => (
                    <Box
                      key={index}
                      w={28}
                      h={28}
                      style={{
                        borderRadius: "var(--mantine-radius-sm)",
                        background: color,
                        border: "1px solid var(--mantine-color-default-border)",
                      }}
                    />
                  ))}
                </Group>

                <Group justify="space-between" wrap="nowrap" align="flex-start">
                  <Title order={5} id={headingId}>
                    {template.name}
                  </Title>
                  <Badge variant="light" color="gray">
                    {t(`presets.category.${template.category}`)}
                  </Badge>
                </Group>

                <Text size="sm" c="dimmed" mih={40}>
                  {t(`presets.descriptions.${template.id}`, { defaultValue: template.description })}
                </Text>

                <Button
                  variant="light"
                  disabled={readOnly}
                  onClick={() => applyPreset(template)}
                  aria-label={t("presets.applyLabel", { name: template.name })}
                >
                  {t("presets.apply")}
                </Button>
              </Stack>
            </Paper>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
