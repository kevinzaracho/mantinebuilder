/**
 * Sizes and visibility of the editor's side panels. Pure helpers: the layout reads and writes
 * localStorage, these decide what a stored value means.
 */

export interface PanelBounds {
  min: number;
  max: number;
  fallback: number;
}

export const LEFT_PANEL_BOUNDS: PanelBounds = { min: 260, max: 520, fallback: 320 };
export const RIGHT_PANEL_BOUNDS: PanelBounds = { min: 280, max: 480, fallback: 320 };
/** Step for keyboard resizing of a splitter, in px. */
export const PANEL_RESIZE_STEP = 16;

export function clampPanelWidth(width: number, bounds: PanelBounds): number {
  if (!Number.isFinite(width)) return bounds.fallback;
  return Math.round(Math.min(bounds.max, Math.max(bounds.min, width)));
}

/** Reads a stored width. Anything that is not a number falls back to the default. */
export function parseStoredWidth(value: string | null, bounds: PanelBounds): number {
  if (value === null || value.trim() === "") return bounds.fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return bounds.fallback;
  return clampPanelWidth(parsed, bounds);
}

/**
 * The width after dragging a splitter. The left panel grows when dragged right, the right panel
 * grows when dragged left.
 */
export function widthAfterDrag(
  startWidth: number,
  deltaX: number,
  side: "left" | "right",
  bounds: PanelBounds,
): number {
  const next = side === "left" ? startWidth + deltaX : startWidth - deltaX;
  return clampPanelWidth(next, bounds);
}
