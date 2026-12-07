/**
 * Theme Editor Store
 *
 * Local state management for the theme editor with undo/redo support.
 * Changes are tracked locally before being synced to the server.
 *
 * Includes preview state for live previewing changes before applying.
 */

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { subscribeWithSelector } from "zustand/middleware";
import { temporal } from "zundo";
import type { MantineThemeOverride } from "@shared/schemas";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import { deepMerge } from "@lib/utils/deep-merge";

/**
 * State tracked in undo/redo history
 */
export interface TrackedThemeEditorState {
  themeData: MantineThemeOverride | null;
}

/**
 * Theme Editor State
 */
export interface ThemeEditorState {
  /** Current theme ID being edited */
  currentThemeId: string | null;
  /** Local theme data (may differ from server) */
  themeData: MantineThemeOverride | null;
  /** The last saved state of the theme (for comparison after undo/redo) */
  savedThemeData: MantineThemeOverride | null;
  /** True if there are local changes not synced to server */
  isDirty: boolean;
  /** True while syncing to server */
  isSyncing: boolean;
  /** Preview overrides - applied visually but not committed until Apply */
  previewOverrides: Partial<MantineThemeOverride> | null;
  /** "rest": REST load and save. "room": the project room delivers and saves changes. */
  syncMode: "rest" | "room";
  /** Room mode: true once the room has delivered the theme */
  roomLoaded: boolean;
}

/**
 * Theme Editor Actions
 */
export interface ThemeEditorActions {
  /** Initialize the store with theme data from server */
  setCurrentTheme: (themeId: string | null, data: MantineThemeOverride | null) => void;
  /** Update the local theme data */
  updateThemeData: (
    updater:
      | Partial<MantineThemeOverride>
      | ((prev: MantineThemeOverride) => Partial<MantineThemeOverride>),
  ) => void;
  /** Set entire theme data (e.g., from JSON editor) */
  setThemeData: (data: MantineThemeOverride | null) => void;
  /** Mark current state as saved */
  markAsSaved: () => void;
  /** Check if current state differs from saved state */
  checkDirtyState: () => boolean;
  /** Mark as synced with server (legacy) */
  markSynced: () => void;
  /** Set syncing state */
  setSyncing: (isSyncing: boolean) => void;
  /** Set dirty state manually */
  setDirty: (isDirty: boolean) => void;
  /** Clear the store */
  clearCurrentTheme: () => void;
  /** Set preview overrides for live preview (does not affect undo/redo) */
  setPreviewOverrides: (overrides: Partial<MantineThemeOverride> | null) => void;
  /** Clear preview overrides */
  clearPreviewOverrides: () => void;
  /** Get effective theme data (themeData merged with previewOverrides) */
  getEffectiveThemeData: () => MantineThemeOverride | null;
  /** Switches between the REST flow and the project room (set by the room binding) */
  setSyncMode: (mode: "rest" | "room") => void;
  /** Room mode: loads the theme the room delivered (first snapshot). Not dirty. */
  loadRoomTheme: (themeId: string, json: MantineThemeOverride | null) => void;
  /**
   * Room mode: sets the theme from the room (remote change or resync), without marking it dirty
   * and without an undo entry. The caller rebases the history.
   */
  applyRoomTheme: (json: MantineThemeOverride | null) => void;
}

/** The editor always works on full defaults, so theme data is merged the same way everywhere. */
function mergeWithDefaults(json: MantineThemeOverride | null): MantineThemeOverride | null {
  return json
    ? (deepMerge({ ...DEFAULT_THEME_SERIALIZABLE }, { ...json }) as MantineThemeOverride)
    : null;
}

/**
 * Deep equality check for theme objects
 */
function areThemesEqual(a: MantineThemeOverride | null, b: MantineThemeOverride | null): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch (error) {
    // Comparison failed, assume different to be safe
    if (import.meta.env.DEV) {
      console.warn("[ThemeEditor] Failed to compare themes:", error);
    }
    return false;
  }
}

/**
 * Deep merge two objects (for preview overrides)
 * Named differently to avoid conflict with the imported deepMerge
 */
function deepMergePreview<T extends Record<string, unknown>>(target: T, source: Partial<T>): T {
  const result = { ...target };
  for (const key in source) {
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      const sourceValue = source[key];
      const targetValue = result[key];
      if (
        sourceValue &&
        typeof sourceValue === "object" &&
        !Array.isArray(sourceValue) &&
        targetValue &&
        typeof targetValue === "object" &&
        !Array.isArray(targetValue)
      ) {
        result[key] = deepMergePreview(
          targetValue as Record<string, unknown>,
          sourceValue as Record<string, unknown>,
        ) as T[Extract<keyof T, string>];
      } else {
        result[key] = sourceValue as T[Extract<keyof T, string>];
      }
    }
  }
  return result;
}

/**
 * Theme Editor Store
 *
 * Uses temporal middleware for undo/redo functionality.
 */
export const useThemeEditorStore = create<ThemeEditorState & ThemeEditorActions>()(
  subscribeWithSelector(
    temporal(
      immer((set, get) => ({
        // Initial state
        currentThemeId: null,
        themeData: null,
        savedThemeData: null,
        isDirty: false,
        isSyncing: false,
        previewOverrides: null,
        syncMode: "rest",
        roomLoaded: false,

        // Actions
        setCurrentTheme: (themeId, data) => {
          set((state) => {
            state.currentThemeId = themeId;
            // Deep merge with DEFAULT_THEME_SERIALIZABLE to ensure all properties exist
            // This prevents "Error loading X" issues when theme only has partial properties
            // Uses serializable version to avoid sending non-serializable props to server
            const mergedData = data
              ? (deepMerge({ ...DEFAULT_THEME_SERIALIZABLE }, { ...data }) as MantineThemeOverride)
              : null;
            state.themeData = mergedData;
            state.savedThemeData = mergedData ? JSON.parse(JSON.stringify(mergedData)) : null;
            state.isDirty = false;
            state.isSyncing = false;
            state.previewOverrides = null;
          });
        },

        updateThemeData: (updater) => {
          set((state) => {
            const currentData = state.themeData ?? {};
            const newData =
              typeof updater === "function"
                ? { ...currentData, ...updater(currentData as MantineThemeOverride) }
                : { ...currentData, ...updater };
            state.themeData = newData;
            state.isDirty = true;
            // Clear preview when committing changes
            state.previewOverrides = null;
          });
        },

        setThemeData: (data) => {
          set((state) => {
            state.themeData = data;
            state.isDirty = true;
            state.previewOverrides = null;
          });
        },

        markAsSaved: () => {
          set((state) => {
            state.savedThemeData = state.themeData
              ? JSON.parse(JSON.stringify(state.themeData))
              : null;
            state.isDirty = false;
          });
        },

        checkDirtyState: () => {
          const state = get();
          return !areThemesEqual(state.themeData, state.savedThemeData);
        },

        markSynced: () => {
          set((state) => {
            state.isDirty = false;
          });
        },

        setSyncing: (isSyncing) => {
          set((state) => {
            state.isSyncing = isSyncing;
          });
        },

        setDirty: (isDirty) => {
          set((state) => {
            state.isDirty = isDirty;
          });
        },

        clearCurrentTheme: () => {
          set((state) => {
            state.currentThemeId = null;
            state.themeData = null;
            state.savedThemeData = null;
            state.isDirty = false;
            state.isSyncing = false;
            state.previewOverrides = null;
          });
        },

        setPreviewOverrides: (overrides) => {
          set((state) => {
            state.previewOverrides = overrides;
          });
        },

        clearPreviewOverrides: () => {
          set((state) => {
            state.previewOverrides = null;
          });
        },

        getEffectiveThemeData: () => {
          const state = get();
          if (!state.themeData) return null;
          if (!state.previewOverrides) return state.themeData;
          return deepMergePreview(
            state.themeData as Record<string, unknown>,
            state.previewOverrides as Record<string, unknown>,
          ) as MantineThemeOverride;
        },

        setSyncMode: (mode) => {
          set((state) => {
            state.syncMode = mode;
          });
        },

        loadRoomTheme: (themeId, json) => {
          set((state) => {
            state.currentThemeId = themeId;
            state.themeData = mergeWithDefaults(json);
            state.savedThemeData = state.themeData
              ? JSON.parse(JSON.stringify(state.themeData))
              : null;
            state.isDirty = false;
            state.previewOverrides = null;
            state.roomLoaded = true;
          });
        },

        applyRoomTheme: (json) => {
          set((state) => {
            state.themeData = mergeWithDefaults(json);
            state.isDirty = false;
          });
        },
      })),
      // Temporal middleware options
      {
        // Only track themeData in history (NOT previewOverrides)
        partialize: (state): TrackedThemeEditorState => ({
          themeData: state.themeData,
        }),
        // Limit history to 50 states
        limit: 50,
        // Use deep equality to avoid storing identical states
        equality: (pastState, currentState) =>
          areThemesEqual(pastState.themeData, currentState.themeData),
      },
    ),
  ),
);
