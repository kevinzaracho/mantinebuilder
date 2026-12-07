/**
 * The main area of the theme editor: workspace tabs (Preview, Palette, Presets, Changes) and the
 * toolbar with the read-only badge and the import / export dialog.
 */

import { lazy, Suspense, useState } from "react";
import { Badge, Box, Button, Group, Tabs } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconArrowsExchange, IconEye } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";
import { useThemeEditorContext } from "./hooks/useThemeEditorContext";
import { ThemeIoModal } from "./io/ThemeIoModal";

const ThemePreview = lazy(() =>
  import("./preview/ThemePreview").then((m) => ({ default: m.ThemePreview })),
);
const PaletteTools = lazy(() =>
  import("./palette/PaletteTools").then((m) => ({ default: m.PaletteTools })),
);
const PresetsGallery = lazy(() =>
  import("./presets/PresetsGallery").then((m) => ({ default: m.PresetsGallery })),
);
const ThemeChanges = lazy(() =>
  import("./changes/ThemeChanges").then((m) => ({ default: m.ThemeChanges })),
);

export const THEME_WORKSPACE_TABS = ["preview", "palette", "presets", "changes"] as const;
export type ThemeWorkspaceTab = (typeof THEME_WORKSPACE_TABS)[number];

export function ThemeWorkspace() {
  const { t } = useTranslation("themeEditor");
  const { readOnly } = useThemeEditorContext();
  const [tab, setTab] = useState<ThemeWorkspaceTab>("preview");
  const [ioOpened, { open: openIo, close: closeIo }] = useDisclosure(false);

  return (
    <Tabs
      value={tab}
      onChange={(value) => value && setTab(value as ThemeWorkspaceTab)}
      keepMounted={false}
    >
      <Group justify="space-between" align="center" gap="sm" px="md" pt="sm" wrap="wrap">
        <Tabs.List>
          {THEME_WORKSPACE_TABS.map((value) => (
            <Tabs.Tab key={value} value={value}>
              {t(`tabs.${value}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>

        <Group gap="xs" wrap="nowrap">
          {readOnly ? (
            <Badge variant="light" color="gray" leftSection={<IconEye size={12} aria-hidden />}>
              {t("viewOnly")}
            </Badge>
          ) : null}
          <Button
            variant="default"
            size="xs"
            leftSection={<IconArrowsExchange size={14} aria-hidden />}
            onClick={openIo}
          >
            {t("importExport")}
          </Button>
        </Group>
      </Group>

      <Box p="md">
        <Suspense fallback={<SimpleFallback />}>
          <Tabs.Panel value="preview" keepMounted={false}>
            <ThemePreview />
          </Tabs.Panel>
          <Tabs.Panel value="palette" keepMounted={false}>
            <PaletteTools />
          </Tabs.Panel>
          <Tabs.Panel value="presets" keepMounted={false}>
            <PresetsGallery />
          </Tabs.Panel>
          <Tabs.Panel value="changes" keepMounted={false}>
            <ThemeChanges onBrowsePresets={() => setTab("presets")} />
          </Tabs.Panel>
        </Suspense>
      </Box>

      <ThemeIoModal opened={ioOpened} onClose={closeIo} />
    </Tabs>
  );
}
