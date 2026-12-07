/**
 * The ghost preview of the page an AI run is editing. Only one page has a preview at a time (a
 * page has one run at a time, and the canvas shows one page). The canvas reads it through
 * `selectGhostFor`; nothing else does.
 */

import { create } from "zustand";
import type { CanvasGhost } from "@renderer/canvas-bridge";
import {
  reduceGhostPreview,
  type GhostAction,
  type GhostOptions,
  type GhostPreview,
} from "../run/ghost-preview";

interface AiGhostState {
  pageId: string | null;
  preview: GhostPreview | null;
  /** Applies one tool event to the preview of `pageId`. Other pages' previews are replaced. */
  dispatch(pageId: string, action: GhostAction, options: GhostOptions): void;
}

export const useAiGhostStore = create<AiGhostState>()((set) => ({
  pageId: null,
  preview: null,
  dispatch: (pageId, action, options) =>
    set((state) => {
      const current = state.pageId === pageId ? state.preview : null;
      const next = reduceGhostPreview(current, action, options);
      if (state.pageId === pageId && next === current) return {};
      return { pageId, preview: next };
    }),
}));

/** The ghost to draw on `pageId`'s canvas, or null. Stable between changes. */
export function selectGhostFor(pageId: string | null) {
  return (state: AiGhostState): CanvasGhost | null =>
    pageId !== null && state.pageId === pageId ? (state.preview?.ghost ?? null) : null;
}
