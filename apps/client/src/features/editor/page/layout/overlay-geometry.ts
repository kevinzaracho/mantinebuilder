/**
 * Where the canvas overlays go. Node rects come from the frame (CSS px in the frame); the viewport
 * shows the frame zoomed and shifted, so an outline is the rect times the zoom, plus the pan.
 */

import type { NodeRect } from "@features/collab/components/CanvasPresence";

export interface ViewRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewSize {
  width: number;
  height: number;
}

/** A node's rect in the viewport, px */
export function frameRectToView(rect: NodeRect, view: { zoom: number; panX: number }): ViewRect {
  return {
    left: view.panX + rect.left * view.zoom,
    top: rect.top * view.zoom,
    width: rect.width * view.zoom,
    height: rect.height * view.zoom,
  };
}

/**
 * Top-left of a floating toolbar for an anchor rect: above the anchor when there is room, below it
 * otherwise, and always inside the viewport horizontally and vertically.
 */
export function placeToolbar(
  anchor: ViewRect,
  viewport: ViewSize,
  toolbar: ViewSize,
  gap = 8,
): { left: number; top: number } {
  const maxLeft = Math.max(0, viewport.width - toolbar.width);
  const maxTop = Math.max(0, viewport.height - toolbar.height);
  const centred = anchor.left + anchor.width / 2 - toolbar.width / 2;
  const left = Math.min(maxLeft, Math.max(0, centred));

  const above = anchor.top - toolbar.height - gap;
  const below = anchor.top + anchor.height + gap;
  const top = above >= 0 ? above : Math.min(maxTop, Math.max(0, below));
  return { left, top };
}

/** Whether a rect is on screen at all (an outline of a node scrolled away is not drawn) */
export function isOnScreen(rect: ViewRect, viewport: ViewSize): boolean {
  return (
    rect.left + rect.width > 0 &&
    rect.top + rect.height > 0 &&
    rect.left < viewport.width &&
    rect.top < viewport.height
  );
}
