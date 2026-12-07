/**
 * Page Node Tree (layers)
 *
 * Renders the node tree of the page with:
 * - Infinite nesting, collapsible rows, expand all and collapse all
 * - Keyboard model (WAI-ARIA tree): Up/Down/Home/End move and select; Right/Left expand, collapse
 *   or move between parent and child; Enter/Space select; F2 renames; Alt+Up/Down reorder;
 *   Alt+Left/Right outdent and indent. Exactly one row is in the tab order (roving tabindex).
 * - Inline rename on double-click or F2
 * - Drag and drop for reordering and reparenting (DragDropProvider)
 * - Extra per-row markers through `renderNodeMarkers` (for example remote selections)
 *
 * PERFORMANCE: only visible rows are rendered; the keyboard model works on a flat list.
 */

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ActionIcon, Box, Group, Stack, Text, Tooltip, VisuallyHidden } from "@mantine/core";
import { IconChevronsDown, IconChevronsUp } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import type { PageNode } from "@shared/schemas";
import {
  DragDropProvider,
  findNodeById,
  canMoveNode,
  useDragDrop,
  DropIndicator,
  noChildren,
} from "../dnd";
import { resolveSectionLanguage } from "../sections";
import { NodeTreeItem } from "./NodeTreeItem";
import {
  isPaletteDrag,
  PALETTE_MIME,
  paletteNode,
  readPalettePayload,
  type PalettePayload,
} from "./palette-drag";
import { PageNodeTreeContext, type PageNodeTreeContextValue } from "./PageNodeTreeContext";
import {
  collectExpandableIds,
  flattenTree,
  indentCommand,
  locateNode,
  moveStepCommand,
  outdentCommand,
  rowIndexOf,
  type FlatTreeItem,
  type MoveCommand,
} from "./tree-model";

export interface PageNodeTreeProps {
  /** Viewers see the tree but cannot change it. */
  readOnly?: boolean;
  /** Extra markers per row, such as other people's selections. Rendered after the row's badges. */
  renderNodeMarkers?: (nodeId: string) => ReactNode;
}

/**
 * Root drop zone for dropping items at root level
 */
function RootDropZone({ onPaletteDrop }: { onPaletteDrop: (payload: PalettePayload) => void }) {
  const { draggingNodeId, updateDropTarget, executeDrop, dropTargetId, isValidDrop } =
    useDragDrop();
  const [paletteOver, setPaletteOver] = useState(false);

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (isPaletteDrag(event.dataTransfer.types)) {
        event.preventDefault();
        setPaletteOver(true);
        return;
      }
      event.preventDefault();
      if (!draggingNodeId) return;
      const rect = event.currentTarget.getBoundingClientRect();
      // The root zone counts as "after" the last item.
      updateDropTarget("__root__", event.clientY, rect);
    },
    [draggingNodeId, updateDropTarget],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setPaletteOver(false);
      if (isPaletteDrag(event.dataTransfer.types)) {
        const payload = readPalettePayload(event.dataTransfer.getData(PALETTE_MIME));
        if (payload) onPaletteDrop(payload);
        return;
      }
      executeDrop();
    },
    [executeDrop, onPaletteDrop],
  );

  const showIndicator = (dropTargetId === "__root__" && draggingNodeId !== null) || paletteOver;

  return (
    <Box
      onDragOver={handleDragOver}
      onDragLeave={() => setPaletteOver(false)}
      onDrop={handleDrop}
      style={{
        minHeight: "40px",
        borderRadius: "var(--mantine-radius-sm)",
        border: showIndicator
          ? `2px dashed ${isValidDrop ? "var(--mantine-color-blue-5)" : "var(--mantine-color-red-5)"}`
          : "2px dashed transparent",
        backgroundColor:
          showIndicator && isValidDrop ? "var(--mantine-color-blue-light)" : "transparent",
        transition: "all 0.15s",
        marginTop: "var(--mantine-spacing-xs)",
      }}
    >
      {showIndicator ? <DropIndicator visible position="after" isValid={isValidDrop} /> : null}
    </Box>
  );
}

/** The row element for a node id, found by its data attribute (ids are not CSS-escaped). */
function rowElementFor(root: HTMLElement | null, nodeId: string): HTMLElement | null {
  if (!root) return null;
  const rows = root.querySelectorAll<HTMLElement>('[role="treeitem"]');
  for (const row of rows) {
    if (row.dataset.nodeId === nodeId) return row;
  }
  return null;
}

function PageNodeTreeInner({
  nodesJson,
  readOnly,
  renderNodeMarkers,
}: {
  nodesJson: PageNode[];
  readOnly: boolean;
  renderNodeMarkers?: (nodeId: string) => ReactNode;
}) {
  const { t, i18n } = useTranslation("pages");
  const selectNode = usePageEditorStore((s) => s.selectNode);
  const selectedNodeId = usePageEditorStore((s) => s.selectedNodeId);
  const moveNode = usePageEditorStore((s) => s.moveNode);
  const updateNodeMeta = usePageEditorStore((s) => s.updateNodeMeta);
  const addNode = usePageEditorStore((s) => s.addNode);
  const { cancelDrag } = useDragDrop();

  const treeRef = useRef<HTMLDivElement>(null);
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  // Mirrors renamingId so a blur after Enter or Escape cannot commit a stale rename.
  const renamingRef = useRef<string | null>(null);
  // Focus is restored after a keyboard move, once the moved row is rendered at its new place.
  const pendingFocusRef = useRef<string | null>(null);

  const rows = useMemo(() => flattenTree(nodesJson, collapsedIds), [nodesJson, collapsedIds]);

  // Roving tab stop: the focused row if it is visible, else the selection, else the first row.
  const tabStopId =
    rowIndexOf(rows, focusedId) !== -1
      ? focusedId
      : rowIndexOf(rows, selectedNodeId) !== -1
        ? selectedNodeId
        : (rows[0]?.id ?? null);

  useEffect(() => {
    const id = pendingFocusRef.current;
    if (id) {
      pendingFocusRef.current = null;
      rowElementFor(treeRef.current, id)?.focus();
    }
  });

  const focusRow = useCallback((nodeId: string) => {
    rowElementFor(treeRef.current, nodeId)?.focus();
  }, []);

  const toggleExpanded = useCallback((nodeId: string) => {
    setCollapsedIds((previous) => {
      const next = new Set(previous);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const onRowFocus = useCallback((nodeId: string) => {
    setFocusedId(nodeId);
  }, []);

  const startRename = useCallback(
    (nodeId: string) => {
      if (readOnly) return;
      renamingRef.current = nodeId;
      setRenamingId(nodeId);
    },
    [readOnly],
  );

  const commitRename = useCallback(
    (nodeId: string, label: string) => {
      if (renamingRef.current !== nodeId) return;
      renamingRef.current = null;
      setRenamingId(null);
      const trimmed = label.trim();
      updateNodeMeta(nodeId, { label: trimmed || undefined });
    },
    [updateNodeMeta],
  );

  const cancelRename = useCallback(() => {
    renamingRef.current = null;
    setRenamingId(null);
  }, []);

  const applyMove = useCallback(
    (command: MoveCommand | null) => {
      if (!command) return;
      const sourceNode = findNodeById(nodesJson, command.nodeId);
      if (!sourceNode) return;
      const targetParent = command.parentId ? findNodeById(nodesJson, command.parentId) : null;
      const validation = canMoveNode({
        sourceNode,
        targetParentId: command.parentId,
        targetParentType: targetParent?.type ?? null,
        nodesJson,
      });
      if (!validation.valid) return;
      moveNode(command.nodeId, command.parentId, command.index);
      pendingFocusRef.current = command.nodeId;
      setFocusedId(command.nodeId);
    },
    [moveNode, nodesJson],
  );

  const focusAndSelect = useCallback(
    (row: FlatTreeItem | undefined) => {
      if (!row) return;
      setFocusedId(row.id);
      selectNode(row.id);
      focusRow(row.id);
    },
    [focusRow, selectNode],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      // Text fields inside a row (inline rename) keep their own keys.
      if (target.closest("input, textarea, select")) return;

      const rowElement = target.closest<HTMLElement>('[role="treeitem"]');
      const nodeId = rowElement?.dataset.nodeId;
      if (!nodeId) return;
      const index = rowIndexOf(rows, nodeId);
      const row = rows[index];
      if (!row) return;
      const moveAllowed = !readOnly && !row.node.meta?.locked && row.slotName === undefined;

      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          if (event.altKey) {
            if (moveAllowed) applyMove(moveStepCommand(nodesJson, nodeId, "down"));
          } else {
            focusAndSelect(rows[index + 1]);
          }
          return;

        case "ArrowUp":
          event.preventDefault();
          if (event.altKey) {
            if (moveAllowed) applyMove(moveStepCommand(nodesJson, nodeId, "up"));
          } else {
            focusAndSelect(rows[index - 1]);
          }
          return;

        case "Home":
          event.preventDefault();
          focusAndSelect(rows[0]);
          return;

        case "End":
          event.preventDefault();
          focusAndSelect(rows[rows.length - 1]);
          return;

        case "ArrowRight":
          event.preventDefault();
          if (event.altKey) {
            if (moveAllowed) applyMove(indentCommand(nodesJson, nodeId));
          } else if (row.expandable && !row.expanded) {
            toggleExpanded(nodeId);
          } else if (row.expanded) {
            const first = rows[index + 1];
            if (first && first.parentId === nodeId) focusAndSelect(first);
          }
          return;

        case "ArrowLeft":
          event.preventDefault();
          if (event.altKey) {
            if (moveAllowed) applyMove(outdentCommand(nodesJson, nodeId));
          } else if (row.expanded) {
            toggleExpanded(nodeId);
          } else if (row.parentId) {
            focusAndSelect(rows.find((candidate) => candidate.id === row.parentId));
          }
          return;

        case "Enter":
        case " ":
          event.preventDefault();
          selectNode(nodeId);
          return;

        case "F2":
          event.preventDefault();
          if (moveAllowed) startRename(nodeId);
          return;

        default:
          return;
      }
    },
    [applyMove, focusAndSelect, nodesJson, readOnly, rows, selectNode, startRename, toggleExpanded],
  );

  /** Inserts a palette entry next to a row (or inside it), as the user dropped it. */
  const insertPalette = useCallback(
    (payload: PalettePayload, targetNodeId: string, position: "before" | "after" | "inside") => {
      if (readOnly) return;
      const node = paletteNode(payload, resolveSectionLanguage(i18n.language));
      if (!node) return;

      const live = usePageEditorStore.getState().nodesJson;
      const location = locateNode(live, targetNodeId);
      if (!location || location.isSlot) return;

      if (position === "inside") {
        const target = findNodeById(live, targetNodeId);
        if (!target || noChildren.includes(target.type)) return;
        addNode(targetNodeId, node);
      } else {
        const index = position === "before" ? location.index : location.index + 1;
        addNode(location.parent?.id ?? null, node, index);
      }
      selectNode(node.id);
    },
    [addNode, i18n.language, readOnly, selectNode],
  );

  const appendPalette = useCallback(
    (payload: PalettePayload) => {
      if (readOnly) return;
      const node = paletteNode(payload, resolveSectionLanguage(i18n.language));
      if (!node) return;
      addNode(null, node);
      selectNode(node.id);
    },
    [addNode, i18n.language, readOnly, selectNode],
  );

  const expandAll = useCallback(() => setCollapsedIds(new Set()), []);
  const collapseAll = useCallback(
    () => setCollapsedIds(new Set(collectExpandableIds(nodesJson))),
    [nodesJson],
  );
  const hasCollapsed = collapsedIds.size > 0;
  const hasExpandable = useMemo(() => collectExpandableIds(nodesJson).length > 0, [nodesJson]);

  const contextValue = useMemo<PageNodeTreeContextValue>(
    () => ({
      readOnly,
      collapsedIds,
      toggleExpanded,
      tabStopId,
      onRowFocus,
      renamingId,
      startRename,
      commitRename,
      cancelRename,
      renderNodeMarkers,
      insertPalette,
      appendPalette,
    }),
    [
      readOnly,
      collapsedIds,
      toggleExpanded,
      tabStopId,
      onRowFocus,
      renamingId,
      startRename,
      commitRename,
      cancelRename,
      renderNodeMarkers,
      insertPalette,
      appendPalette,
    ],
  );

  return (
    <PageNodeTreeContext.Provider value={contextValue}>
      <Stack gap="xs" data-testid="page-node-tree">
        <Group justify="space-between" wrap="nowrap" px={2}>
          <Text size="xs" c="dimmed" fw={600} tt="uppercase" lts={0.5}>
            {t("tree.title")}
          </Text>
          <Group gap={2} wrap="nowrap">
            <Tooltip label={t("tree.expandAll")}>
              <ActionIcon
                size="sm"
                variant="subtle"
                color="gray"
                aria-label={t("tree.expandAll")}
                disabled={!hasCollapsed}
                onClick={expandAll}
              >
                <IconChevronsDown size="0.875rem" />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t("tree.collapseAll")}>
              <ActionIcon
                size="sm"
                variant="subtle"
                color="gray"
                aria-label={t("tree.collapseAll")}
                disabled={!hasExpandable}
                onClick={collapseAll}
              >
                <IconChevronsUp size="0.875rem" />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>

        <VisuallyHidden id="page-node-tree-help">{t("tree.keyboardHelp")}</VisuallyHidden>

        <Box
          ref={treeRef}
          role="tree"
          aria-label={t("tree.label")}
          aria-describedby="page-node-tree-help"
          aria-multiselectable={false}
          onKeyDown={handleKeyDown}
          onClick={() => selectNode(null)}
          onDragEnd={cancelDrag}
          style={{ minHeight: "100%" }}
        >
          <Stack gap={2}>
            {nodesJson.map((node, index) => (
              <NodeTreeItem
                key={node.id}
                node={node}
                depth={0}
                posInSet={index + 1}
                setSize={nodesJson.length}
              />
            ))}
          </Stack>
        </Box>

        {readOnly ? null : <RootDropZone onPaletteDrop={appendPalette} />}
      </Stack>
    </PageNodeTreeContext.Provider>
  );
}

/**
 * Main PageNodeTree component. Wraps the tree with the drag and drop provider.
 */
export function PageNodeTree({ readOnly = false, renderNodeMarkers }: PageNodeTreeProps) {
  const nodesJson = usePageEditorStore((s) => s.nodesJson);
  const moveNode = usePageEditorStore((s) => s.moveNode);

  // Defer tree updates so they don't block higher-priority renders (canvas, inspector)
  const deferredNodes = useDeferredValue(nodesJson);

  return (
    <DragDropProvider nodesJson={nodesJson} onMoveNode={moveNode}>
      <PageNodeTreeInner
        nodesJson={deferredNodes}
        readOnly={readOnly}
        renderNodeMarkers={renderNodeMarkers}
      />
    </DragDropProvider>
  );
}
