/**
 * The left panel of the page editor: Layers (the component tree), Pages (the project's pages) and
 * Insert (add components). The panels are hosted here; their content is owned by the layers,
 * pages and insert components. Tabs stay mounted, so the tree keeps its expanded nodes.
 */

import type { ReactNode } from "react";
import { Box, Stack, Text, Tabs, TabsList, TabsPanel, TabsTab } from "@mantine/core";
import { IconFile, IconLayersSubtract, IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useEditorLayoutStore, type LeftTab } from "./editor-layout-store";

export interface LeftPanelProps {
  /** The component tree */
  layers: ReactNode;
  /** The project's pages */
  pages: ReactNode;
  /** Adds components to the page (the insert panel's content) */
  insert: ReactNode;
  /** Viewers: the panels show, but nothing in them changes the page */
  readOnly: boolean;
}

const TAB_VALUES: readonly LeftTab[] = ["layers", "pages", "insert"];
const isLeftTab = (value: string | null): value is LeftTab =>
  value !== null && (TAB_VALUES as readonly string[]).includes(value);

export function LeftPanel({ layers, pages, insert, readOnly }: LeftPanelProps) {
  const { t } = useTranslation("editor");
  const tab = useEditorLayoutStore((s) => s.leftTab);
  const setTab = useEditorLayoutStore((s) => s.setLeftTab);

  return (
    <Tabs
      value={tab}
      onChange={(value) => {
        if (isLeftTab(value)) setTab(value);
      }}
      style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
      styles={{ panel: { flex: 1, minHeight: 0, overflow: "hidden" } }}
    >
      <TabsList px="xs" pt="xs" grow aria-label={t("layout.leftTabs")}>
        <TabsTab value="layers" leftSection={<IconLayersSubtract size={14} aria-hidden />}>
          {t("layout.tabLayers")}
        </TabsTab>
        <TabsTab value="pages" leftSection={<IconFile size={14} aria-hidden />}>
          {t("layout.tabPages")}
        </TabsTab>
        <TabsTab value="insert" leftSection={<IconPlus size={14} aria-hidden />}>
          {t("layout.tabInsert")}
        </TabsTab>
      </TabsList>

      <TabsPanel value="layers" style={{ flex: 1, minHeight: 0 }}>
        <Box h="100%" inert={readOnly}>
          {layers}
        </Box>
      </TabsPanel>

      <TabsPanel value="pages" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        <Box p="sm">{pages}</Box>
      </TabsPanel>

      <TabsPanel value="insert" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        <Stack gap="xs" p="sm" inert={readOnly}>
          <Text size="xs" c="dimmed">
            {t("layout.insertHint")}
          </Text>
          {insert}
        </Stack>
      </TabsPanel>
    </Tabs>
  );
}
