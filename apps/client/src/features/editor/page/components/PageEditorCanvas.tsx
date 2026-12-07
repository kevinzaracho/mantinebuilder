import { Alert, Box, Center, Group, Loader, Stack, Text } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { useCallback, useEffect, useMemo, memo } from "react";
import { useTranslation } from "react-i18next";
import { usePageEditorContext } from "../context/PageEditorContext";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { usePageFonts } from "@hooks/fonts/use-page-fonts";
import { IframeCanvas } from "../iframe/IframeCanvas";
import { AiEmptyPrompt } from "@features/ai/components/AiEmptyPrompt";
import { selectGhostFor, useAiGhostStore } from "@features/ai/store/ai-ghost-store";
import { AddComponentPopup } from "@features/pages/components/AddComponentPopup";
import { createNodeWithDefaults } from "@features/pages/default-props";
import type { PageNode } from "@shared/schemas";
import type { CanvasTextStyle } from "@renderer/canvas-bridge";
import type { NodeRect } from "@features/collab/components/CanvasPresence";
import { CanvasViewport } from "../layout/CanvasViewport";
import { CanvasToolbar } from "../layout/CanvasToolbar";
import { NodeBreadcrumb } from "../layout/NodeBreadcrumb";
import { NodeOverlays } from "../layout/NodeOverlays";
import { InlineTextEditor } from "../layout/InlineTextEditor";
import { NodeContextMenu, type ContextAction } from "../layout/NodeContextMenu";
import { useCanvasViewStore } from "../layout/canvas-view-store";
import { openAiPanel } from "../editing/run-action";
import { nextSelectionForClick } from "../editing/click-selection";
import {
  copySelectedText,
  deleteSelected,
  duplicateSelected,
  moveSelected,
  pasteText,
  selectNodeById,
  selectParent,
  wrapSelected,
  type WrapperType,
} from "../editing/commands";
import { findNode, isTextType, parentIdOf } from "../editing/tree-nav";

/**
 * Extract font IDs from preview props (for live preview of font changes)
 */
function extractPreviewFontIds(
  previewProps: Record<string, Record<string, unknown>> | null,
): string[] {
  if (!previewProps) return [];
  const fontIds: string[] = [];
  for (const nodeProps of Object.values(previewProps)) {
    const ff = nodeProps.ff;
    if (typeof ff === "string" && ff.length > 0) {
      fontIds.push(ff);
    }
  }
  return fontIds;
}

/** The page's own text of a text node (its children, when that is a string) */
function textOf(nodes: PageNode[], nodeId: string): string {
  const node = findNode(nodes, nodeId);
  const children = node?.props?.children;
  return typeof children === "string" ? children : "";
}

export interface PageEditorCanvasProps {
  /**
   * The last saved page, shown read-only while the room is unreachable and has not delivered the
   * page yet. Null when the canvas shows the page of the editor's store.
   */
  offlineNodes: PageNode[] | null;
  /** Where the AI empty prompt sends its requests. Null for a page without a target. */
  aiTarget: { projectId: string; pageId: string; localProject: boolean } | null;
}

export const PageEditorCanvas = memo(function PageEditorCanvas({
  offlineNodes,
  aiTarget,
}: PageEditorCanvasProps) {
  const { t } = useTranslation(["editor", "ai"]);
  const {
    nodesJson,
    selectedNodeId,
    outlinedNodeId,
    selectNode,
    setOutlinedNode,
    readOnly: pageReadOnly,
    keyboard,
    updateNodeProps,
  } = usePageEditorContext();
  const canvasSettings = usePageEditorStore((s) => s.canvasSettings);
  const previewProps = usePageEditorStore((s) => s.previewProps);
  // The AI run's ghost preview for this page: drawn on the canvas, never stored in the page
  const currentPageId = usePageEditorStore((s) => s.currentPageId);
  const ghost = useAiGhostStore(selectGhostFor(currentPageId));
  const syncMode = usePageEditorStore((s) => s.syncMode);
  const roomLoaded = usePageEditorStore((s) => s.roomLoaded);

  const frameWidth = useCanvasViewStore((s) => s.frameWidth);
  const hoveredNodeId = useCanvasViewStore((s) => s.hoveredNodeId);
  const textEdit = useCanvasViewStore((s) => s.textEdit);
  const contextMenu = useCanvasViewStore((s) => s.contextMenu);
  const rects = useCanvasViewStore((s) => s.rects);
  const zoom = useCanvasViewStore((s) => s.zoom);
  const panX = useCanvasViewStore((s) => s.panX);
  const containerWidth = useCanvasViewStore((s) => s.containerWidth);
  const containerHeight = useCanvasViewStore((s) => s.containerHeight);

  const nodes = offlineNodes ?? nodesJson;
  const readOnly = pageReadOnly || offlineNodes !== null;

  // Extract font IDs from preview props for live preview
  const previewFontIds = useMemo(() => extractPreviewFontIds(previewProps), [previewProps]);

  // Load and inject fonts used in the page (including preview fonts)
  const { fontFamilyMap } = usePageFonts(nodes, previewFontIds);

  // The canvas keeps the rects of the nodes the overlays draw
  const highlightedNodeIds = useMemo(
    () =>
      [selectedNodeId, hoveredNodeId, textEdit?.nodeId ?? null, outlinedNodeId].filter(
        (id): id is string => id !== null,
      ),
    [selectedNodeId, hoveredNodeId, textEdit, outlinedNodeId],
  );

  // Leaving the editor: nothing from this page stays hovered or half-edited
  useEffect(() => {
    return () => {
      useCanvasViewStore.setState({
        hoveredNodeId: null,
        textEdit: null,
        contextMenu: null,
        panning: false,
      });
    };
  }, []);

  // ─── Canvas events ───────────────────────────────────────────────

  const handleNodeSelection = useCallback(
    (clickedNodeId: string, ctrlKey: boolean) => {
      if (offlineNodes) return;
      selectNode(nextSelectionForClick(nodes, selectedNodeId, clickedNodeId, ctrlKey));
    },
    [offlineNodes, nodes, selectedNodeId, selectNode],
  );

  const handleEmptyClick = useCallback(() => {
    selectNode(null);
    setOutlinedNode(null);
    useCanvasViewStore.getState().closeContextMenu();
  }, [selectNode, setOutlinedNode]);

  /** Frame coordinates of a context menu, in the viewport */
  const viewportPoint = useCallback((x: number, y: number) => {
    const view = useCanvasViewStore.getState();
    return { x: view.panX + x * view.zoom, y: y * view.zoom };
  }, []);

  const handleNodeContextMenu = useCallback(
    (nodeId: string, x: number, y: number) => {
      if (offlineNodes) return;
      selectNode(nodeId);
      const point = viewportPoint(x, y);
      useCanvasViewStore.getState().openContextMenu({ nodeId, ...point });
    },
    [offlineNodes, selectNode, viewportPoint],
  );

  const handleEmptyContextMenu = useCallback(
    (x: number, y: number) => {
      if (offlineNodes) return;
      const point = viewportPoint(x, y);
      useCanvasViewStore.getState().openContextMenu({ nodeId: null, ...point });
    },
    [offlineNodes, viewportPoint],
  );

  const handleNodeDoubleClicked = useCallback(
    (nodeId: string, rect: NodeRect, style: CanvasTextStyle) => {
      if (readOnly) return;
      const node = findNode(nodesJson, nodeId);
      if (!node || !isTextType(node.type)) return;
      useCanvasViewStore.getState().openTextEdit({ nodeId, rect, style });
    },
    [nodesJson, readOnly],
  );

  const handleWheelZoom = useCallback((deltaY: number, clientX: number) => {
    const view = useCanvasViewStore.getState();
    view.zoomWheel(deltaY, view.panX + clientX * view.zoom);
  }, []);

  // ─── Inline text edit ────────────────────────────────────────────

  const commitText = useCallback(
    (nodeId: string, text: string) => {
      useCanvasViewStore.getState().endTextEdit();
      if (readOnly) return;
      const current = textOf(usePageEditorStore.getState().nodesJson, nodeId);
      if (text !== current) updateNodeProps(nodeId, { children: text });
    },
    [readOnly, updateNodeProps],
  );

  const cancelText = useCallback(() => {
    useCanvasViewStore.getState().endTextEdit();
  }, []);

  // ─── Context menu and selection toolbar ──────────────────────────

  const openAi = useCallback(() => {
    openAiPanel();
  }, []);

  const pasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (pasteText(text) === null) {
        notifications.show({ message: t("editor:stage.clipboardEmpty"), color: "gray" });
      }
    } catch {
      // The browser may not let the page read the clipboard: the keyboard still pastes
      notifications.show({ message: t("editor:stage.clipboardBlocked"), color: "gray" });
    }
  }, [t]);

  const runContextAction = useCallback(
    (action: ContextAction) => {
      const menu = useCanvasViewStore.getState().contextMenu;
      useCanvasViewStore.getState().closeContextMenu();
      if (!menu) return;
      if (menu.nodeId) selectNodeById(menu.nodeId);

      switch (action) {
        case "copy": {
          const text = copySelectedText();
          if (text) void navigator.clipboard?.writeText(text);
          return;
        }
        case "paste":
          void pasteFromClipboard();
          return;
        case "duplicate":
          duplicateSelected();
          return;
        case "delete":
          deleteSelected();
          return;
        case "moveUp":
          moveSelected(-1);
          return;
        case "moveDown":
          moveSelected(1);
          return;
        case "selectParent":
          selectParent();
          return;
        case "askAi":
          if (menu.nodeId) selectNodeById(menu.nodeId);
          openAi();
          return;
        default: {
          const wrapper = action.slice("wrap:".length) as WrapperType;
          wrapSelected(wrapper);
        }
      }
    },
    [openAi, pasteFromClipboard],
  );

  // ─── Loading and offline states ──────────────────────────────────

  // In room mode the canvas waits for the room's first snapshot (the offline case is handled
  // above: the last saved page is shown read-only instead)
  const waitingForRoom = !offlineNodes && syncMode === "room" && !roomLoaded;
  if (!nodes || waitingForRoom) {
    return (
      <Center h="100%">
        <Loader size="lg" />
      </Center>
    );
  }

  const isEmptyPage = !offlineNodes && nodes.length === 0;
  const contextCanSelectParent =
    contextMenu?.nodeId != null && parentIdOf(nodes, contextMenu.nodeId) !== null;

  // ─── Iframe-based canvas ──────────────────────────────────────────
  return (
    <CanvasViewport
      stage={
        <>
          <IframeCanvas
            fill
            frameWidth={frameWidth}
            nodesJson={nodes}
            selectedNodeId={offlineNodes ? null : selectedNodeId}
            outlinedNodeId={outlinedNodeId}
            canvasSettings={canvasSettings}
            fontFamilyMap={fontFamilyMap}
            previewProps={previewProps}
            highlightedNodeIds={highlightedNodeIds}
            ghost={ghost}
            onNodeClicked={handleNodeSelection}
            onEmptyClick={handleEmptyClick}
            onNodeHovered={(nodeId) => useCanvasViewStore.getState().setHovered(nodeId)}
            onNodeContextMenu={handleNodeContextMenu}
            onEmptyContextMenu={handleEmptyContextMenu}
            onNodeDoubleClicked={handleNodeDoubleClicked}
            onKeyDown={keyboard.canvasKeyDown}
            onKeyUp={keyboard.canvasKeyUp}
            onWheelZoom={handleWheelZoom}
            onClipboard={keyboard.canvasClipboard}
            onRectsChange={(next) => useCanvasViewStore.getState().setRects(next)}
          />
          {textEdit && (
            <InlineTextEditor
              key={textEdit.nodeId}
              edit={textEdit}
              initialText={textOf(nodes, textEdit.nodeId)}
              background={
                canvasSettings.backgroundColor === "body" || !canvasSettings.backgroundColor
                  ? "var(--mantine-color-body)"
                  : canvasSettings.backgroundColor
              }
              onCommit={(text) => commitText(textEdit.nodeId, text)}
              onCancel={cancelText}
            />
          )}
        </>
      }
    >
      <NodeOverlays
        nodes={nodes}
        selectedNodeId={offlineNodes ? null : selectedNodeId}
        hoveredNodeId={offlineNodes ? null : hoveredNodeId}
        rects={rects}
        zoom={zoom}
        panX={panX}
        viewport={{ width: containerWidth, height: containerHeight }}
        readOnly={readOnly}
        onSelectParent={() => selectParent()}
        onDuplicate={() => duplicateSelected()}
        onDelete={() => deleteSelected()}
        onAskAi={() => {
          openAi();
        }}
      />

      {!offlineNodes && (
        <NodeBreadcrumb nodes={nodes} selectedNodeId={selectedNodeId} onSelect={selectNode} />
      )}

      <CanvasToolbar />

      {contextMenu && (
        <NodeContextMenu
          menu={contextMenu}
          canSelectParent={contextCanSelectParent}
          readOnly={readOnly}
          onAction={runContextAction}
          onClose={() => useCanvasViewStore.getState().closeContextMenu()}
        />
      )}

      {offlineNodes && <OfflineBanner />}

      {isEmptyPage && aiTarget && (
        <>
          <AiEmptyPrompt
            projectId={aiTarget.projectId}
            pageId={aiTarget.pageId}
            localProject={aiTarget.localProject}
          />
          <Box
            pos="absolute"
            left={0}
            right={0}
            bottom={64}
            style={{ display: "flex", justifyContent: "center", pointerEvents: "none" }}
          >
            <Group gap="xs" style={{ pointerEvents: "auto" }}>
              {!readOnly && (
                <AddComponentPopup
                  buttonVariant="button"
                  buttonLabel={t("editor:addComponent")}
                  onSelect={(type) => {
                    usePageEditorStore.getState().addNode(null, createNodeWithDefaults(type));
                  }}
                />
              )}
              <Text size="xs" c="dimmed">
                {t("editor:stage.emptyPaste")}
              </Text>
            </Group>
          </Box>
        </>
      )}
    </CanvasViewport>
  );
});

/** A calm notice above the canvas while the page is the last saved version */
function OfflineBanner() {
  const { t } = useTranslation("editor");
  return (
    <Box
      pos="absolute"
      top={12}
      component="output"
      left="50%"
      style={{
        transform: "translateX(-50%)",
        zIndex: 9,
        maxWidth: "min(560px, calc(100% - 24px))",
      }}
    >
      <Alert
        color="yellow"
        variant="light"
        radius="md"
        py={6}
        icon={<IconInfoCircle size={16} aria-hidden />}
      >
        <Stack gap={0}>
          <Text size="sm" fw={600}>
            {t("stage.offlineTitle")}
          </Text>
          <Text size="xs">{t("stage.offlineBody")}</Text>
        </Stack>
      </Alert>
    </Box>
  );
}
