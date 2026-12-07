/**
 * The editor's panels: widths, whether each side is open, and the left tab. Widths and open state
 * are kept in localStorage, so the layout comes back the way the user left it.
 */

import { create } from "zustand";
import {
  LEFT_PANEL_BOUNDS,
  RIGHT_PANEL_BOUNDS,
  clampPanelWidth,
  parseStoredWidth,
} from "./panel-layout";

export type LeftTab = "layers" | "pages" | "insert";

const KEYS = {
  leftWidth: "mantinebuilder:editor:left-width",
  rightWidth: "mantinebuilder:editor:right-width",
  leftOpen: "mantinebuilder:editor:left-open",
  rightOpen: "mantinebuilder:editor:right-open",
} as const;

function readItem(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Storage unavailable (private mode): the layout lasts for this visit only
  }
}

export interface EditorLayoutState {
  leftWidth: number;
  rightWidth: number;
  leftOpen: boolean;
  rightOpen: boolean;
  leftTab: LeftTab;
}

export interface EditorLayoutActions {
  setLeftWidth: (width: number) => void;
  setRightWidth: (width: number) => void;
  setLeftOpen: (open: boolean) => void;
  setRightOpen: (open: boolean) => void;
  /** Opens both panels, or closes both when they are open (Mod+\) */
  togglePanels: () => void;
  setLeftTab: (tab: LeftTab) => void;
}

function initialState(): EditorLayoutState {
  return {
    leftWidth: parseStoredWidth(readItem(KEYS.leftWidth), LEFT_PANEL_BOUNDS),
    rightWidth: parseStoredWidth(readItem(KEYS.rightWidth), RIGHT_PANEL_BOUNDS),
    leftOpen: readItem(KEYS.leftOpen) !== "false",
    rightOpen: readItem(KEYS.rightOpen) !== "false",
    leftTab: "layers",
  };
}

export const useEditorLayoutStore = create<EditorLayoutState & EditorLayoutActions>()(
  (set, get) => ({
    ...initialState(),

    setLeftWidth: (width) => {
      const next = clampPanelWidth(width, LEFT_PANEL_BOUNDS);
      writeItem(KEYS.leftWidth, String(next));
      set({ leftWidth: next });
    },

    setRightWidth: (width) => {
      const next = clampPanelWidth(width, RIGHT_PANEL_BOUNDS);
      writeItem(KEYS.rightWidth, String(next));
      set({ rightWidth: next });
    },

    setLeftOpen: (open) => {
      writeItem(KEYS.leftOpen, String(open));
      set({ leftOpen: open });
    },

    setRightOpen: (open) => {
      writeItem(KEYS.rightOpen, String(open));
      set({ rightOpen: open });
    },

    togglePanels: () => {
      const { leftOpen, rightOpen } = get();
      const open = !(leftOpen && rightOpen);
      writeItem(KEYS.leftOpen, String(open));
      writeItem(KEYS.rightOpen, String(open));
      set({ leftOpen: open, rightOpen: open });
    },

    setLeftTab: (tab) => set({ leftTab: tab }),
  }),
);
