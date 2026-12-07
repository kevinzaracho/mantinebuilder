/**
 * DOM helpers for the canvas. The canvas is served from the editor's own origin, so the editor can
 * read a node's box and typography straight from the frame (the canvas also sends them on a double
 * click). Both sides use the same reader, so an inline editor matches the text under it.
 */

import type { CanvasTextStyle } from "@renderer/canvas-bridge";
import type { NodeRect } from "@features/collab/components/CanvasPresence";

export const CANVAS_FRAME_SELECTOR = 'iframe[title="Page Canvas"]';

/** The typography and padding of an element, as the inline editor needs them */
export function readTextStyle(element: Element, view: Window): CanvasTextStyle {
  const style = view.getComputedStyle(element);
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    textAlign: style.textAlign,
    textTransform: style.textTransform,
    color: style.color,
    paddingTop: style.paddingTop,
    paddingRight: style.paddingRight,
    paddingBottom: style.paddingBottom,
    paddingLeft: style.paddingLeft,
    borderRadius: style.borderRadius,
  };
}

export interface MeasuredNode {
  /** In the canvas viewport, px; the canvas frame's origin is the stage's origin */
  rect: NodeRect;
  style: CanvasTextStyle;
}

/**
 * Measures a rendered node from the editor (same origin as the canvas). Null when the canvas is
 * not mounted or the node is not on it (hidden, or not rendered yet).
 */
export function measureCanvasNode(nodeId: string): MeasuredNode | null {
  const frame = document.querySelector<HTMLIFrameElement>(CANVAS_FRAME_SELECTOR);
  const view = frame?.contentWindow;
  const doc = frame?.contentDocument;
  if (!view || !doc) return null;

  const element = doc.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(nodeId)}"]`);
  if (!element) return null;

  const box = element.getBoundingClientRect();
  return {
    rect: { top: box.top, left: box.left, width: box.width, height: box.height },
    style: readTextStyle(element, view),
  };
}
