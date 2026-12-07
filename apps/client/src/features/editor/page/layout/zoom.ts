/**
 * Zoom and pan math for the canvas. Pure: the viewport measures its size, these functions decide
 * the zoom and the horizontal pan. The frame keeps its device width; zoom scales it with a CSS
 * transform, so the page never re-lays out while the user zooms a single step.
 */

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 4;
/** The steps Mod+= and Mod+- walk through. Wheel and pinch zoom continuously between them. */
export const ZOOM_STEPS: readonly number[] = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
/** Space kept around the frame when it is fitted to the canvas, in px. */
export const FIT_PADDING = 48;
/** Largest wheel delta that counts, so one fast flick cannot jump the zoom. */
const WHEEL_DELTA_LIMIT = 200;
const WHEEL_SENSITIVITY = 0.0025;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

/** The next zoom step up (direction 1) or down (-1), from any zoom. */
export function nextZoomStep(zoom: number, direction: 1 | -1): number {
  const epsilon = 1e-6;
  if (direction > 0) {
    return ZOOM_STEPS.find((step) => step > zoom + epsilon) ?? ZOOM_MAX;
  }
  const below = ZOOM_STEPS.filter((step) => step < zoom - epsilon);
  return below.length > 0 ? (below[below.length - 1] ?? ZOOM_MIN) : ZOOM_MIN;
}

/** Zoom after a wheel or pinch delta (ctrl+wheel). Negative delta zooms in. */
export function wheelZoom(zoom: number, deltaY: number): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return clampZoom(zoom);
  const limited = Math.max(-WHEEL_DELTA_LIMIT, Math.min(WHEEL_DELTA_LIMIT, deltaY));
  return clampZoom(zoom * Math.exp(-limited * WHEEL_SENSITIVITY));
}

/** The zoom that fits the frame's width in the canvas, never above 100%. */
export function fitZoom(containerWidth: number, frameWidth: number): number {
  if (containerWidth <= 0 || frameWidth <= 0) return 1;
  const available = Math.max(0, containerWidth - FIT_PADDING * 2);
  return clampZoom(Math.min(1, available / frameWidth));
}

/**
 * Keeps the frame on screen: centred when it is narrower than the canvas, and never pulled past
 * its edges when it is wider.
 */
export function clampPanX(
  panX: number,
  containerWidth: number,
  frameWidth: number,
  zoom: number,
): number {
  const scaled = frameWidth * zoom;
  if (scaled <= containerWidth) return (containerWidth - scaled) / 2;
  return Math.min(0, Math.max(containerWidth - scaled, panX));
}

/** The pan that centres the frame at this zoom. */
export function centeredPanX(containerWidth: number, frameWidth: number, zoom: number): number {
  return clampPanX((containerWidth - frameWidth * zoom) / 2, containerWidth, frameWidth, zoom);
}

/**
 * Zooms to `nextZoom` keeping the point under `anchorX` (canvas px) where it is: the cursor stays
 * on the same spot of the page while the user zooms with the wheel.
 */
export function zoomAtAnchor(
  view: { zoom: number; panX: number },
  nextZoom: number,
  anchorX: number,
  containerWidth: number,
  frameWidth: number,
): { zoom: number; panX: number } {
  const zoom = clampZoom(nextZoom);
  const pageX = (anchorX - view.panX) / view.zoom;
  const panX = clampPanX(anchorX - pageX * zoom, containerWidth, frameWidth, zoom);
  return { zoom, panX };
}

/** A zoom as shown to people: "100%", "37%". */
export function formatZoom(zoom: number): string {
  return `${Math.round(zoom * 100)}%`;
}
