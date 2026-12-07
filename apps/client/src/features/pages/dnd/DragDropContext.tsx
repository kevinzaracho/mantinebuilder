/**
 * Drag and Drop Provider
 *
 * Provides global state for drag and drop operations in the component tree.
 * Uses React context for sharing state between NodeTreeItem components.
 */

import { useState, useCallback, useMemo, type ReactNode } from "react";
import type { PageNode } from "@shared/schemas";
import { notifications } from "@mantine/notifications";
import { IconAlertCircle } from "@tabler/icons-react";
import { createElement } from "react";
import {
  canMoveNode,
  findNodeById,
  calculateDropPosition,
  getDropTargetInfo,
  type MoveValidation,
} from "./drag-drop-utils";
import { noChildren } from "./component-nesting-rules";
import {
  DragDropContext,
  type DragDropState,
  type DragDropContextValue,
} from "./drag-drop-context-value";

// Re-export types and context for backwards compatibility
export { DragDropContext };
export type { DragDropState, DragDropContextValue } from "./drag-drop-context-value";

interface DragDropProviderProps {
  children: ReactNode;
  nodesJson: PageNode[];
  onMoveNode: (nodeId: string, newParentId: string | null, index?: number) => void;
}

export function DragDropProvider({ children, nodesJson, onMoveNode }: DragDropProviderProps) {
  const [state, setState] = useState<DragDropState>({
    draggingNodeId: null,
    dropTargetId: null,
    dropPosition: null,
    isValidDrop: false,
    errorMessage: null,
  });

  const startDrag = useCallback((nodeId: string) => {
    setState({
      draggingNodeId: nodeId,
      dropTargetId: null,
      dropPosition: null,
      isValidDrop: false,
      errorMessage: null,
    });
  }, []);

  const updateDropTarget = useCallback(
    (targetNodeId: string | null, mouseY: number, targetRect: DOMRect | null) => {
      if (!state.draggingNodeId) return;

      // If no target, clear drop state
      if (!targetNodeId || !targetRect) {
        setState((prev) => ({
          ...prev,
          dropTargetId: null,
          dropPosition: null,
          isValidDrop: false,
          errorMessage: null,
        }));
        return;
      }

      // Don't allow dropping on self
      if (targetNodeId === state.draggingNodeId) {
        setState((prev) => ({
          ...prev,
          dropTargetId: null,
          dropPosition: null,
          isValidDrop: false,
          errorMessage: null,
        }));
        return;
      }

      // Handle special case: dropping at root level
      if (targetNodeId === "__root__") {
        const sourceNode = findNodeById(nodesJson, state.draggingNodeId);
        if (!sourceNode) return;

        // Validate move to root
        const validation: MoveValidation = canMoveNode({
          sourceNode,
          targetParentId: null,
          targetParentType: null,
          nodesJson,
        });

        setState((prev) => ({
          ...prev,
          dropTargetId: "__root__",
          dropPosition: "after",
          isValidDrop: validation.valid,
          errorMessage: validation.error ?? null,
        }));
        return;
      }

      // Get the target node to check if it can have children
      const targetNode = findNodeById(nodesJson, targetNodeId);
      const canTargetHaveChildren = targetNode ? !noChildren.includes(targetNode.type) : false;

      // Calculate drop position
      const position = calculateDropPosition(mouseY, targetRect, canTargetHaveChildren);

      // Get the effective parent for this drop
      const { parentId: effectiveParentId } = getDropTargetInfo(nodesJson, targetNodeId, position);

      // Find the source node
      const sourceNode = findNodeById(nodesJson, state.draggingNodeId);
      if (!sourceNode) return;

      // Get target parent type
      let targetParentType: string | null = null;
      if (position === "inside") {
        targetParentType = targetNode?.type ?? null;
      } else if (effectiveParentId) {
        const parentNode = findNodeById(nodesJson, effectiveParentId);
        targetParentType = parentNode?.type ?? null;
      }

      // Validate the move
      const validation: MoveValidation = canMoveNode({
        sourceNode,
        targetParentId: position === "inside" ? targetNodeId : effectiveParentId,
        targetParentType,
        nodesJson,
      });

      setState((prev) => ({
        ...prev,
        dropTargetId: targetNodeId,
        dropPosition: position,
        isValidDrop: validation.valid,
        errorMessage: validation.error ?? null,
      }));
    },
    [state.draggingNodeId, nodesJson],
  );

  const executeDrop = useCallback(() => {
    setState((currentState) => {
      if (
        !currentState.draggingNodeId ||
        !currentState.dropTargetId ||
        !currentState.dropPosition
      ) {
        return {
          draggingNodeId: null,
          dropTargetId: null,
          dropPosition: null,
          isValidDrop: false,
          errorMessage: null,
        };
      }

      if (!currentState.isValidDrop) {
        // Show error notification
        notifications.show({
          id: "dnd-error",
          title: "Cannot move component",
          message: currentState.errorMessage || "Invalid move",
          color: "red",
          icon: createElement(IconAlertCircle, { size: 16 }),
          autoClose: 3000,
        });
        return {
          draggingNodeId: null,
          dropTargetId: null,
          dropPosition: null,
          isValidDrop: false,
          errorMessage: null,
        };
      }

      // Handle special case: dropping at root level
      if (currentState.dropTargetId === "__root__") {
        // Move to root as last item
        onMoveNode(currentState.draggingNodeId, null, nodesJson.length);
        return {
          draggingNodeId: null,
          dropTargetId: null,
          dropPosition: null,
          isValidDrop: false,
          errorMessage: null,
        };
      }

      // Get drop target info
      const { parentId, index } = getDropTargetInfo(
        nodesJson,
        currentState.dropTargetId,
        currentState.dropPosition,
      );

      // Execute the move
      onMoveNode(currentState.draggingNodeId, parentId, index);

      // Clear state
      return {
        draggingNodeId: null,
        dropTargetId: null,
        dropPosition: null,
        isValidDrop: false,
        errorMessage: null,
      };
    });
  }, [nodesJson, onMoveNode]);

  const cancelDrag = useCallback(() => {
    setState({
      draggingNodeId: null,
      dropTargetId: null,
      dropPosition: null,
      isValidDrop: false,
      errorMessage: null,
    });
  }, []);

  const isDragSource = useCallback(
    (nodeId: string) => state.draggingNodeId === nodeId,
    [state.draggingNodeId],
  );

  const isDropTarget = useCallback(
    (nodeId: string) => state.dropTargetId === nodeId && state.isValidDrop,
    [state.dropTargetId, state.isValidDrop],
  );

  const isInvalidTarget = useCallback(
    (nodeId: string) => state.dropTargetId === nodeId && !state.isValidDrop,
    [state.dropTargetId, state.isValidDrop],
  );

  const value = useMemo<DragDropContextValue>(
    () => ({
      ...state,
      startDrag,
      updateDropTarget,
      executeDrop,
      cancelDrag,
      isDragSource,
      isDropTarget,
      isInvalidTarget,
    }),
    [
      state,
      startDrag,
      updateDropTarget,
      executeDrop,
      cancelDrag,
      isDragSource,
      isDropTarget,
      isInvalidTarget,
    ],
  );

  return <DragDropContext.Provider value={value}>{children}</DragDropContext.Provider>;
}
