/**
 * Outlines over the canvas: the node under the pointer (a thin outline with its name) and the
 * selection (a stronger outline, its name, and a floating toolbar of the common actions). They are
 * drawn in viewport pixels, so they stay crisp at every zoom.
 */

import { ActionIcon, Box, Group, Paper, Text, Tooltip } from "@mantine/core";
import { IconArrowUp, IconCopy, IconSparkles, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PageNode } from "@shared/schemas";
import type { NodeRect } from "@features/collab/components/CanvasPresence";
import { findNode, nodeName, parentIdOf } from "../editing/tree-nav";
import { frameRectToView, isOnScreen, placeToolbar, type ViewRect } from "./overlay-geometry";

const TOOLBAR_SIZE = { width: 4 * 36 + 24, height: 40 };
const SELECTION_COLOR = "var(--mantine-color-blue-6)";
const HOVER_COLOR = "var(--mantine-color-blue-4)";

export interface NodeOverlaysProps {
  nodes: PageNode[];
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  rects: Record<string, NodeRect>;
  zoom: number;
  panX: number;
  viewport: { width: number; height: number };
  /** Viewers cannot change the page: no toolbar actions that change it */
  readOnly: boolean;
  onSelectParent: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAskAi: () => void;
}

export function NodeOverlays({
  nodes,
  selectedNodeId,
  hoveredNodeId,
  rects,
  zoom,
  panX,
  viewport,
  readOnly,
  onSelectParent,
  onDuplicate,
  onDelete,
  onAskAi,
}: NodeOverlaysProps) {
  const { t } = useTranslation("editor");

  const hovered = hoveredNodeId && hoveredNodeId !== selectedNodeId ? hoveredNodeId : null;
  const hoverRect = hovered ? viewOf(rects, hovered, zoom, panX, viewport) : null;
  const hoverNode = hovered ? findNode(nodes, hovered) : null;

  const selection = selectedNodeId ? viewOf(rects, selectedNodeId, zoom, panX, viewport) : null;
  const selectionNode = selectedNodeId ? findNode(nodes, selectedNodeId) : null;

  return (
    <>
      {hoverRect && hoverNode && (
        <Outline
          rect={hoverRect}
          color={HOVER_COLOR}
          width={1}
          label={nodeName(hoverNode)}
          testId="node-hover-outline"
        />
      )}

      {selection && selectionNode && (
        <>
          <Outline
            rect={selection}
            color={SELECTION_COLOR}
            width={2}
            label={nodeName(selectionNode)}
            testId="node-selection-outline"
          />
          <SelectionToolbar
            anchor={selection}
            viewport={viewport}
            readOnly={readOnly}
            canSelectParent={selectedNodeId !== null && parentIdOf(nodes, selectedNodeId) !== null}
            label={t("stage.selectionToolbar")}
            onSelectParent={onSelectParent}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
            onAskAi={onAskAi}
          />
        </>
      )}
    </>
  );
}

function viewOf(
  rects: Record<string, NodeRect>,
  nodeId: string,
  zoom: number,
  panX: number,
  viewport: { width: number; height: number },
): ViewRect | null {
  const rect = rects[nodeId];
  if (!rect) return null;
  const view = frameRectToView(rect, { zoom, panX });
  return isOnScreen(view, viewport) ? view : null;
}

function Outline({
  rect,
  color,
  width,
  label,
  testId,
}: {
  rect: ViewRect;
  color: string;
  width: number;
  label: string;
  testId: string;
}) {
  return (
    <Box
      data-testid={testId}
      aria-hidden
      style={{
        position: "absolute",
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        boxShadow: `inset 0 0 0 ${width}px ${color}`,
        borderRadius: 2,
        pointerEvents: "none",
        zIndex: 6,
      }}
    >
      <Text
        component="span"
        size="xs"
        fw={600}
        style={{
          position: "absolute",
          top: -20,
          left: -1,
          padding: "1px 6px",
          borderRadius: 4,
          background: color,
          color: "white",
          whiteSpace: "nowrap",
          maxWidth: 240,
          overflow: "hidden",
          textOverflow: "ellipsis",
          lineHeight: "16px",
        }}
      >
        {label}
      </Text>
    </Box>
  );
}

function SelectionToolbar({
  anchor,
  viewport,
  readOnly,
  canSelectParent,
  label,
  onSelectParent,
  onDuplicate,
  onDelete,
  onAskAi,
}: {
  anchor: ViewRect;
  viewport: { width: number; height: number };
  readOnly: boolean;
  canSelectParent: boolean;
  label: string;
  onSelectParent: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAskAi: () => void;
}) {
  const { t } = useTranslation("editor");
  const at = placeToolbar(anchor, viewport, TOOLBAR_SIZE);

  return (
    <Paper
      role="toolbar"
      aria-label={label}
      shadow="md"
      radius="md"
      withBorder
      p={4}
      style={{
        position: "absolute",
        left: at.left,
        top: at.top,
        zIndex: 8,
      }}
    >
      <Group gap={4} wrap="nowrap">
        <Tooltip label={t("stage.selectParent")} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t("stage.selectParent")}
            disabled={!canSelectParent}
            onClick={onSelectParent}
          >
            <IconArrowUp size={16} aria-hidden />
          </ActionIcon>
        </Tooltip>
        {!readOnly && (
          <Tooltip label={t("stage.duplicate")} withArrow>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={t("stage.duplicate")}
              onClick={onDuplicate}
            >
              <IconCopy size={16} aria-hidden />
            </ActionIcon>
          </Tooltip>
        )}
        {!readOnly && (
          <Tooltip label={t("stage.delete")} withArrow>
            <ActionIcon
              variant="subtle"
              color="red"
              aria-label={t("stage.delete")}
              onClick={onDelete}
            >
              <IconTrash size={16} aria-hidden />
            </ActionIcon>
          </Tooltip>
        )}
        {!readOnly && (
          <Tooltip label={t("stage.askAi")} withArrow>
            <ActionIcon
              variant="light"
              color="blue"
              aria-label={t("stage.askAi")}
              onClick={onAskAi}
            >
              <IconSparkles size={16} aria-hidden />
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
    </Paper>
  );
}
