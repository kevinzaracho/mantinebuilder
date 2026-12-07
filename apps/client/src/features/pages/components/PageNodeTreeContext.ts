import { createContext, useContext, type ReactNode } from "react";
import type { PalettePayload } from "./palette-drag";

/** State the tree root shares with its rows. Kept apart from the rows so they stay simple. */
export interface PageNodeTreeContextValue {
  /** Viewers see the tree but cannot rename, hide, lock, move or drag. */
  readOnly: boolean;
  collapsedIds: ReadonlySet<string>;
  toggleExpanded: (nodeId: string) => void;
  /** The one row that is in the tab order (roving tabindex). */
  tabStopId: string | null;
  onRowFocus: (nodeId: string) => void;
  /** Row being renamed inline, if any. */
  renamingId: string | null;
  startRename: (nodeId: string) => void;
  commitRename: (nodeId: string, label: string) => void;
  cancelRename: () => void;
  /**
   * Extra markers at the end of a row, for example the avatars of other people who have the
   * node selected. The realtime layer supplies this; the tree does not know about presence.
   */
  renderNodeMarkers?: ((nodeId: string) => ReactNode) | undefined;
  /** Inserts a palette entry before, after or inside a row, where the user dropped it. */
  insertPalette: (
    payload: PalettePayload,
    targetNodeId: string,
    position: "before" | "after" | "inside",
  ) => void;
  /** Appends a palette entry to the end of the page. */
  appendPalette: (payload: PalettePayload) => void;
}

export const PageNodeTreeContext = createContext<PageNodeTreeContextValue | null>(null);

export function usePageNodeTreeContext(): PageNodeTreeContextValue {
  const value = useContext(PageNodeTreeContext);
  if (!value) {
    throw new Error("NodeTreeItem must be rendered inside PageNodeTree");
  }
  return value;
}
