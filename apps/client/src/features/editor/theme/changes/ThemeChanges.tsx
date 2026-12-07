/**
 * Changes tab: every value that differs from Mantine's default, grouped by section, with a reset
 * per section and a reset for the whole theme.
 */

import { useMemo } from "react";
import {
  Button,
  ColorSwatch,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { IconCheck, IconRotateClockwise } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../hooks/useThemeEditorContext";
import { diffThemes, formatDiffPath, type ThemeDiffEntry } from "../lib/theme-diff";
import { MANTINE_DEFAULTS, themeWithDefaults } from "../lib/theme-io";
import {
  resetPatchForSection,
  sectionForKey,
  THEME_SECTIONS,
  type ThemeSection,
} from "../lib/theme-sections";

const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const MAX_VALUE_LENGTH = 60;

function formatValue(value: unknown): string {
  if (value === undefined) return "-";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH - 1)}…` : text;
}

function ValueCell({ value }: { value: unknown }) {
  const isColor = typeof value === "string" && HEX_COLOR.test(value);
  return (
    <Group gap={6} wrap="nowrap">
      {isColor ? <ColorSwatch color={value} size={14} withShadow={false} aria-hidden /> : null}
      <Text size="sm" ff="monospace" truncate="end">
        {formatValue(value)}
      </Text>
    </Group>
  );
}

export function ThemeChanges({ onBrowsePresets }: { onBrowsePresets: () => void }) {
  const { t } = useTranslation(["themeEditor", "editor"]);
  const { themeData, readOnly, updateTheme, replaceTheme } = useThemeEditorContext();

  const groups = useMemo(() => {
    const entries = diffThemes(MANTINE_DEFAULTS, themeWithDefaults(themeData));
    const bySection = new Map<ThemeSection, ThemeDiffEntry[]>();
    for (const entry of entries) {
      const section = sectionForKey(entry.topKey);
      bySection.set(section, [...(bySection.get(section) ?? []), entry]);
    }
    return {
      total: entries.length,
      sections: THEME_SECTIONS.flatMap((section) => {
        const rows = bySection.get(section);
        return rows ? [{ section, rows }] : [];
      }),
    };
  }, [themeData]);

  const resetAll = () => {
    modals.openConfirmModal({
      title: t("changes.resetAllTitle"),
      children: <Text size="sm">{t("changes.resetAllText")}</Text>,
      labels: { confirm: t("changes.resetAll"), cancel: t("editor:cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => {
        replaceTheme(themeWithDefaults(MANTINE_DEFAULTS));
        notifications.show({ message: t("changes.resetDone"), color: "teal" });
      },
    });
  };

  if (groups.total === 0) {
    return (
      <Stack align="center" gap="sm" py="xl">
        <ThemeIcon variant="light" size={48} radius="xl" color="teal">
          <IconCheck size={24} aria-hidden />
        </ThemeIcon>
        <Title order={4} ta="center">
          {t("changes.none")}
        </Title>
        <Text size="sm" c="dimmed" ta="center">
          {t("changes.noneText")}
        </Text>
        <Button variant="light" onClick={onBrowsePresets}>
          {t("changes.browsePresets")}
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" gap="sm" wrap="wrap">
        <Stack gap={2}>
          <Title order={4}>{t("changes.title")}</Title>
          <Text component="output" size="sm" c="dimmed">
            {t("changes.count", { count: groups.total })}
          </Text>
        </Stack>
        {readOnly ? null : (
          <Button variant="default" color="red" onClick={resetAll}>
            {t("changes.resetAll")}
          </Button>
        )}
      </Group>

      {groups.sections.map(({ section, rows }) => {
        const label = t(`themeEditor:sections.${section}`);
        const headingId = `changes-${section}-title`;
        return (
          <Paper
            key={section}
            component="section"
            withBorder
            radius="md"
            aria-labelledby={headingId}
          >
            <Group justify="space-between" wrap="nowrap" p="sm">
              <Title order={5} id={headingId}>
                {label}
              </Title>
              {readOnly ? null : (
                <Button
                  size="xs"
                  variant="subtle"
                  color="gray"
                  leftSection={<IconRotateClockwise size={14} aria-hidden />}
                  aria-label={t("resetSection", { section: label })}
                  onClick={() => updateTheme(resetPatchForSection(section, MANTINE_DEFAULTS))}
                >
                  {t("resetSection", { section: label })}
                </Button>
              )}
            </Group>

            <Table.ScrollContainer minWidth={420}>
              <Table verticalSpacing="xs" horizontalSpacing="sm" withRowBorders>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t("changes.setting")}</Table.Th>
                    <Table.Th>{t("changes.defaultValue")}</Table.Th>
                    <Table.Th>{t("changes.currentValue")}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {rows.map((row) => (
                    <Table.Tr key={formatDiffPath(row.path)}>
                      <Table.Td>
                        <Text size="sm" ff="monospace">
                          {formatDiffPath(row.path)}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <ValueCell value={row.from} />
                      </Table.Td>
                      <Table.Td>
                        <ValueCell value={row.to} />
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        );
      })}
    </Stack>
  );
}
