/**
 * Page Editor Sidebar
 *
 * Two tabs over the page: Layers (the node tree) and Insert (components and sections). Inserted
 * nodes go right after the selected node, or to the end of the page when nothing is selected.
 * Read-only users keep both tabs for browsing, but change nothing.
 *
 * Note: Header with menu is now provided via Shell's sidebarHeader prop.
 * Note: Preview button is now in the header via PreviewPopoverButton.
 */

import { Box, Button, ScrollArea, Stack, Tabs, Text, ThemeIcon } from "@mantine/core";
import { IconLayersLinked, IconPlus, IconSquarePlus } from "@tabler/icons-react";
import { memo, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PageNode } from "@shared/schemas";
import { usePageEditorContext } from "../context/PageEditorContext";
import { PageNodeTree } from "@features/pages/components/PageNodeTree";
import { InsertPanel } from "@features/pages/components/InsertPanel";
import { insertionPoint } from "@features/pages/components/insertion-point";
import { usePageEditorReadOnly } from "@features/pages/components/usePageEditorReadOnly";
import { RemoteSelectionDots } from "@features/collab/components/RemoteSelectionDots";

type SidebarTab = "layers" | "insert";

/** The sidebar body. Local projects and server projects differ only in the read-only check. */
export function PageEditorSidebarBody({
  readOnly,
  only,
}: {
  readOnly: boolean;
  /** Render a single view without the inner tabs (the editor layout has its own tabs). */
  only?: SidebarTab | undefined;
}) {
  const { t } = useTranslation("editor");
  const [tab, setTab] = useState<SidebarTab>("layers");
  const { addNode, selectNode, selectedNodeId, nodesJson, getNodeIndex, getParentNode } =
    usePageEditorContext();

  const handleInsert = useCallback(
    (node: PageNode) => {
      if (readOnly) return;
      const point = insertionPoint(selectedNodeId, {
        getNodeIndex,
        getParentNode,
        rootCount: nodesJson.length,
      });
      addNode(point.parentId, node, point.index);
      selectNode(node.id);
    },
    [addNode, getNodeIndex, getParentNode, nodesJson.length, readOnly, selectNode, selectedNodeId],
  );

  const layersView =
    nodesJson.length === 0 ? (
      <Stack align="center" gap="sm" p="md" pt="xl" data-testid="layers-empty">
        <ThemeIcon size="xl" variant="light" color="gray" radius="xl" aria-hidden>
          <IconLayersLinked size="1.25rem" />
        </ThemeIcon>
        <Text fw={600} size="sm" ta="center">
          {t("sidebar.emptyTitle")}
        </Text>
        <Text size="xs" c="dimmed" ta="center">
          {readOnly ? t("sidebar.emptyReadOnly") : t("sidebar.emptyHint")}
        </Text>
        {readOnly || only ? null : (
          <Button
            size="xs"
            variant="light"
            leftSection={<IconPlus size="0.875rem" />}
            onClick={() => setTab("insert")}
          >
            {t("sidebar.openInsert")}
          </Button>
        )}
      </Stack>
    ) : (
      <ScrollArea h="100%" type="hover" offsetScrollbars overscrollBehavior="contain">
        <Box p="md" pt="xs" style={{ minWidth: "max-content" }}>
          <PageNodeTree
            readOnly={readOnly}
            renderNodeMarkers={(nodeId) => <RemoteSelectionDots nodeId={nodeId} />}
          />
        </Box>
      </ScrollArea>
    );
  const insertView = <InsertPanel onInsert={handleInsert} readOnly={readOnly} />;

  if (only === "layers") {
    return (
      <Box h="100%" pt="xs">
        {layersView}
      </Box>
    );
  }
  if (only === "insert") {
    return (
      <Box h="100%" p="md" pt="xs">
        {insertView}
      </Box>
    );
  }

  return (
    <Tabs
      value={tab}
      onChange={(value) => setTab(value === "insert" ? "insert" : "layers")}
      keepMounted
      h="100%"
      display="grid"
      style={{ gridTemplateRows: "auto minmax(0, 1fr)" }}
    >
      <Tabs.List grow px="xs" pt="xs">
        <Tabs.Tab value="layers" leftSection={<IconLayersLinked size="0.875rem" />}>
          {t("sidebar.layers")}
        </Tabs.Tab>
        <Tabs.Tab value="insert" leftSection={<IconSquarePlus size="0.875rem" />}>
          {t("sidebar.insert")}
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="layers" mih={0} h="100%" pt="xs">
        {layersView}
      </Tabs.Panel>

      <Tabs.Panel value="insert" mih={0} h="100%" p="md" pt="xs">
        {insertView}
      </Tabs.Panel>
    </Tabs>
  );
}

export const PageEditorSidebar = memo(function PageEditorSidebar({
  only,
}: {
  only?: SidebarTab | undefined;
}) {
  const readOnly = usePageEditorReadOnly();
  return <PageEditorSidebarBody readOnly={readOnly} only={only} />;
});
