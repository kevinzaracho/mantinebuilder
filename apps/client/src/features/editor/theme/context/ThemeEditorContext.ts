import { createContext, useContext } from "react";
import { MantineThemeOverride } from "@shared/schemas";
import { ThemeSection } from "../types";

/**
 * Minimal query result type for theme editor.
 * Supports both React Query results and local storage results.
 */
export interface ThemeQueryResult {
  data?: { name: string; json: MantineThemeOverride | null } | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  isFetching: boolean;
  isRefetching: boolean;
}

/**
 * Minimal mutation result type for theme editor.
 * Supports both React Query mutations and local storage mutations.
 */
export interface ThemeMutationResult {
  mutateAsync: (params: { json: unknown }) => Promise<unknown>;
  isPending: boolean;
}

export interface ThemeEditorContextValue {
  themeId: string | undefined;
  themeData: MantineThemeOverride | null;
  /** Effective theme data with preview overrides applied (for visual rendering) */
  effectiveThemeData: MantineThemeOverride | null;
  queryThemeEditor: ThemeQueryResult;
  mutationUpdateTheme: ThemeMutationResult;
  isWorking: boolean;
  /** Update theme data locally (does NOT sync to server) */
  updateTheme: (
    updater:
      | Partial<MantineThemeOverride>
      | ((prev: MantineThemeOverride) => Partial<MantineThemeOverride>),
  ) => void;
  /** True for viewers: controls are inert and every write is ignored. */
  readOnly: boolean;
  /** Replace the whole theme (presets, imports, resets). One undo step. Ignored when read-only. */
  replaceTheme: (theme: MantineThemeOverride) => void;
  /** Save theme to server (call when user clicks Save button) */
  saveTheme: () => Promise<void>;
  /** True if there are unsaved local changes */
  isDirty: boolean;
  /** True while saving to server */
  isSaving: boolean;
  /** True if last save attempt failed */
  saveError: boolean;
  /** Set preview overrides for live preview (does not commit changes) */
  previewTheme: (overrides: Partial<MantineThemeOverride>) => void;
  /** Clear preview overrides (restores to committed state) */
  clearPreview: () => void;
  // Expanded sections state
  expandedSections: ThemeSection[];
  toggleSection: (section: ThemeSection) => void;
  expandAll: () => void;
  collapseAll: () => void;
  isExpanded: (section: ThemeSection) => boolean;
  // JSON modal
  openJsonModal: () => void;
  // Undo/Redo
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export const ThemeEditorContext = createContext<ThemeEditorContextValue | null>(null);

export function useThemeEditorContext(): ThemeEditorContextValue {
  const context = useContext(ThemeEditorContext);
  if (!context) {
    throw new Error("useThemeEditorContext must be used within a ThemeEditorProvider");
  }
  return context;
}
