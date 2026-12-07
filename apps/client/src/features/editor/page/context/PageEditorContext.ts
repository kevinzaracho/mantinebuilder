import { createContext, useContext } from "react";
import type { PageNode } from "@shared/schemas";
import type { PageEditorKeyboard } from "../hooks/usePageEditorKeyboard";

export interface PageEditorContextValue {
  /** Viewer, or a room page not loaded yet: the page cannot be changed from here */
  readOnly: boolean;
  /** Keys and clipboard data forwarded from the canvas */
  keyboard: PageEditorKeyboard;

  // Page data
  pageId: string;
  pageName: string;
  projectId: string;

  // Node tree (array of root-level nodes)
  nodesJson: PageNode[];

  // Editor state
  selectedNodeId: string | null; // Currently being edited in inspector
  outlinedNodeId: string | null; // Currently showing outline on canvas
  isDirty: boolean;
  isSaving: boolean;
  saveError: boolean; // True if last save failed

  // Loading state (for local projects)
  isLoading?: boolean;
  isError?: boolean;
  error?: Error | null;

  // Undo/Redo state
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  selectNode: (nodeId: string | null) => void;
  setOutlinedNode: (nodeId: string | null) => void;
  updateNodeProps: (nodeId: string, props: Record<string, unknown>) => void;
  updateNodeMeta: (nodeId: string, meta: Record<string, unknown>) => void;
  addNode: (parentId: string | null, node: PageNode, index?: number) => void;
  removeNode: (nodeId: string) => void;
  moveNode: (nodeId: string, newParentId: string | null, index?: number) => void;
  duplicateNode: (nodeId: string) => string | null;
  toggleNodeVisibility: (nodeId: string) => void;
  getNodeIndex: (nodeId: string) => number;
  getNodeSiblings: (nodeId: string) => PageNode[];
  getNodeById: (nodeId: string) => PageNode | null;
  getParentNode: (nodeId: string) => PageNode | null;
  savePage: () => Promise<void>;

  // Undo/Redo actions
  undo: () => void;
  redo: () => void;

  // Preview actions (for live preview in popovers)
  setPreviewProps: (nodeId: string, props: Record<string, unknown>) => void;
  clearPreviewProps: () => void;
}

export const PageEditorContext = createContext<PageEditorContextValue | null>(null);

export function usePageEditorContext() {
  const context = useContext(PageEditorContext);
  if (!context) {
    throw new Error("usePageEditorContext must be used within a PageEditorProvider");
  }
  return context;
}
