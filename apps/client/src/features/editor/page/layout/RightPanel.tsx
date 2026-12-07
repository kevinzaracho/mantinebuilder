/**
 * The right panel of the page editor: Design (the component inspector), AI (the assistant) and
 * Code (the generated code). The tab lives in the AI store, because AI flows open the AI tab
 * themselves. Tabs stay mounted, so the inspector keeps its scroll and the AI conversation its
 * composer; the code tab only renders while it is open.
 */

import { Suspense, lazy, type ReactNode } from "react";
import { Box, Center, Loader, Tabs, TabsList, TabsPanel, TabsTab } from "@mantine/core";
import { IconCode, IconPencil, IconSparkles } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useAiConversationStore, type PanelTab } from "@features/ai/store/ai-conversation-store";
import { findNode } from "../editing/tree-nav";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";

// The generator is large: it loads when someone opens the Code tab
const CodeTab = lazy(() => import("./CodeTab").then((module) => ({ default: module.CodeTab })));

export interface RightPanelProps {
  /** The inspector (U3's design panel) */
  design: ReactNode;
  /** The AI panel, or null when the page has no AI target */
  ai: ReactNode | null;
  /** Viewers and pages not loaded yet: the panels show, but nothing in them changes the page */
  readOnly: boolean;
  pageName: string;
}

const isPanelTab = (value: string | null): value is PanelTab =>
  value === "inspector" || value === "ai" || value === "code";

export function RightPanel({ design, ai, readOnly, pageName }: RightPanelProps) {
  const { t } = useTranslation("editor");
  const tab = useAiConversationStore((s) => s.panelTab);

  const nodes = usePageEditorStore((s) => s.nodesJson);
  const selectedId = usePageEditorStore((s) => s.selectedNodeId);
  const canvasBackground = usePageEditorStore((s) => s.canvasSettings.backgroundColor);
  const selected = selectedId ? findNode(nodes, selectedId) : null;

  return (
    <Tabs
      value={tab}
      onChange={(value) => {
        if (isPanelTab(value)) useAiConversationStore.getState().setPanelTab(value);
      }}
      style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
      styles={{ panel: { flex: 1, minHeight: 0, overflow: "hidden" } }}
    >
      <TabsList px="xs" pt="xs" grow aria-label={t("layout.rightTabs")}>
        <TabsTab value="inspector" leftSection={<IconPencil size={14} aria-hidden />}>
          {t("layout.tabDesign")}
        </TabsTab>
        {ai !== null && (
          <TabsTab value="ai" leftSection={<IconSparkles size={14} aria-hidden />}>
            {t("layout.tabAi")}
          </TabsTab>
        )}
        <TabsTab value="code" leftSection={<IconCode size={14} aria-hidden />}>
          {t("layout.tabCode")}
        </TabsTab>
      </TabsList>

      <TabsPanel value="inspector" style={{ flex: 1, minHeight: 0 }}>
        <Box h="100%" inert={readOnly}>
          {design}
        </Box>
      </TabsPanel>

      {ai !== null && (
        <TabsPanel value="ai" style={{ flex: 1, minHeight: 0 }}>
          <Box h="100%" inert={readOnly}>
            {ai}
          </Box>
        </TabsPanel>
      )}

      <TabsPanel value="code" keepMounted={false} style={{ flex: 1, minHeight: 0 }}>
        <Box h="100%" style={{ overflow: "auto" }} p="xs">
          <Suspense
            fallback={
              <Center py="xl">
                <Loader size="sm" />
              </Center>
            }
          >
            <CodeTab
              nodes={nodes}
              selected={selected}
              pageName={pageName}
              canvasBackground={
                canvasBackground === "var(--mantine-color-body)" ? undefined : canvasBackground
              }
            />
          </Suspense>
        </Box>
      </TabsPanel>
    </Tabs>
  );
}
