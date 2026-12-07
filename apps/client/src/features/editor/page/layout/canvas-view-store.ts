/**
 * What the canvas shows of itself: device frame, zoom and pan, what is hovered, the inline text
 * edit and the open context menu. Ephemeral (not saved, not part of the undo history): the page
 * itself lives in the page store.
 */

import { create } from "zustand";
import type { NodeRect } from "@features/collab/components/CanvasPresence";
import type { CanvasTextStyle } from "@renderer/canvas-bridge";
import { measureCanvasNode } from "../iframe/canvas-dom";
import { clampDeviceWidth, presetWidth, type DeviceId } from "../iframe/viewport-presets";
import { centeredPanX, clampPanX, fitZoom, nextZoomStep, wheelZoom, zoomAtAnchor } from "./zoom";

/** An inline text edit: the node, and where and how it is drawn on the canvas */
export interface TextEdit {
  nodeId: string;
  rect: NodeRect;
  style: CanvasTextStyle;
}

/** A context menu opened on a node (or on the empty canvas: nodeId null), in client px */
export interface ContextMenuState {
  nodeId: string | null;
  x: number;
  y: number;
}

export const DEFAULT_FRAME_WIDTH = 1440;

export interface CanvasViewState {
  /** Size of the canvas viewport, measured by the viewport */
  containerWidth: number;
  containerHeight: number;
  device: DeviceId;
  /** Device width of the frame, CSS px */
  frameWidth: number;
  zoom: number;
  /** Horizontal offset of the frame in the viewport, px (the frame's top stays at 0) */
  panX: number;
  /** True once the view was fitted to the canvas (the first measure, or a device change) */
  fitted: boolean;
  /** True while Space is held: a drag pans instead of selecting */
  panning: boolean;
  hoveredNodeId: string | null;
  /** Rects of the nodes the editor asked for, in the canvas viewport */
  rects: Record<string, NodeRect>;
  textEdit: TextEdit | null;
  contextMenu: ContextMenuState | null;
}

export interface CanvasViewActions {
  /** The viewport measured itself. The first real size fits the frame. */
  measure: (width: number, height: number) => void;
  /** Switches device. A custom device takes its width from `customWidth`. Fits the frame. */
  setDevice: (device: DeviceId, customWidth?: number) => void;
  /** Zooms to fit the frame's width, never above 100%, and centres it */
  fit: () => void;
  /** Zooms to a level, keeping the point under `anchorX` (viewport px, default the centre) */
  setZoom: (zoom: number, anchorX?: number) => void;
  zoomStep: (direction: 1 | -1) => void;
  /** Ctrl/Cmd + wheel or pinch: `deltaY` from the wheel event, `anchorX` where the pointer is */
  zoomWheel: (deltaY: number, anchorX: number) => void;
  resetZoom: () => void;
  panBy: (dx: number) => void;
  setPanning: (panning: boolean) => void;
  setHovered: (nodeId: string | null) => void;
  setRects: (rects: Record<string, NodeRect>) => void;
  /** Opens the inline editor on a node, measured from the canvas. False when it is not drawn. */
  beginTextEdit: (nodeId: string) => boolean;
  openTextEdit: (edit: TextEdit) => void;
  endTextEdit: () => void;
  openContextMenu: (menu: ContextMenuState) => void;
  closeContextMenu: () => void;
}

function frameFits(state: CanvasViewState): { zoom: number; panX: number } {
  const zoom = fitZoom(state.containerWidth, state.frameWidth);
  return { zoom, panX: centeredPanX(state.containerWidth, state.frameWidth, zoom) };
}

export const useCanvasViewStore = create<CanvasViewState & CanvasViewActions>()((set, get) => ({
  containerWidth: 0,
  containerHeight: 0,
  device: "desktop",
  frameWidth: DEFAULT_FRAME_WIDTH,
  zoom: 1,
  panX: 0,
  fitted: false,
  panning: false,
  hoveredNodeId: null,
  rects: {},
  textEdit: null,
  contextMenu: null,

  measure: (width, height) => {
    const before = get();
    const sized = before.containerWidth !== width || before.containerHeight !== height;
    const shouldFit = !before.fitted && width > 0;
    set({ containerWidth: width, containerHeight: height });
    if (shouldFit) {
      const fitted = frameFits({ ...get() });
      set({ ...fitted, fitted: true });
      return;
    }
    if (sized && before.fitted) {
      const state = get();
      set({ panX: clampPanX(state.panX, width, state.frameWidth, state.zoom) });
    }
  },

  setDevice: (device, customWidth) => {
    const state = get();
    const width =
      device === "custom"
        ? clampDeviceWidth(customWidth ?? state.frameWidth)
        : (presetWidth(device) ?? state.frameWidth);
    set({ device, frameWidth: width });
    get().fit();
  },

  fit: () => {
    set({ ...frameFits(get()), fitted: true });
  },

  setZoom: (zoom, anchorX) => {
    const state = get();
    const anchor = anchorX ?? state.containerWidth / 2;
    const next = zoomAtAnchor(state, zoom, anchor, state.containerWidth, state.frameWidth);
    set({ zoom: next.zoom, panX: next.panX });
  },

  zoomStep: (direction) => {
    get().setZoom(nextZoomStep(get().zoom, direction));
  },

  zoomWheel: (deltaY, anchorX) => {
    get().setZoom(wheelZoom(get().zoom, deltaY), anchorX);
  },

  resetZoom: () => {
    get().setZoom(1);
  },

  panBy: (dx) => {
    const state = get();
    set({ panX: clampPanX(state.panX + dx, state.containerWidth, state.frameWidth, state.zoom) });
  },

  setPanning: (panning) => {
    if (get().panning !== panning) set({ panning });
  },

  setHovered: (nodeId) => {
    if (get().hoveredNodeId !== nodeId) set({ hoveredNodeId: nodeId });
  },

  setRects: (rects) => set({ rects }),

  beginTextEdit: (nodeId) => {
    const measured = measureCanvasNode(nodeId);
    if (!measured) return false;
    set({ textEdit: { nodeId, rect: measured.rect, style: measured.style }, contextMenu: null });
    return true;
  },

  openTextEdit: (edit) => set({ textEdit: edit, contextMenu: null }),

  endTextEdit: () => set({ textEdit: null }),

  openContextMenu: (menu) => set({ contextMenu: menu, hoveredNodeId: null }),

  closeContextMenu: () => set({ contextMenu: null }),
}));
