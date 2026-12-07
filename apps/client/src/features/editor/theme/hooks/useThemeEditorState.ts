import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDisclosure } from "@mantine/hooks";
import { MantineThemeOverride } from "@shared/schemas";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useCollabStore } from "@features/collab/collab-store";
import { useRoomSession } from "@features/collab/room-provider";
import { MutationUpdateTheme } from "../api/MutationUpdateTheme";
import { ALL_THEME_SECTIONS, ThemeSection } from "../types";
import { useQueryThemeEditor } from "./useQueryThemeEditor";
import { useThemeEditorStore } from "../store/themeEditorStore";
import { useThemeEditorHistory } from "./useThemeEditorHistory";
import { useThemeEditorKeyboard } from "./useThemeEditorKeyboard";

/**
 * Deep merge two objects (for preview overrides)
 */
function deepMerge<T extends Record<string, unknown>>(target: T, source: Partial<T>): T {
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
        result[key] = deepMerge(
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

export function useThemeEditorState(themeId: string | undefined) {
  const { t } = useTranslation("editor");
  const { t: tCollab } = useTranslation("collab");
  const { queryThemeEditor } = useQueryThemeEditor({ themeId });
  const { mutationUpdateTheme } = MutationUpdateTheme();
  const session = useRoomSession();
  const syncMode = useThemeEditorStore((state) => state.syncMode);

  // Local store for undo/redo and preview - use selectors for specific values
  const currentThemeId = useThemeEditorStore((state) => state.currentThemeId);
  const themeData = useThemeEditorStore((state) => state.themeData);
  const previewOverrides = useThemeEditorStore((state) => state.previewOverrides);
  const isDirty = useThemeEditorStore((state) => state.isDirty);
  const setCurrentTheme = useThemeEditorStore((state) => state.setCurrentTheme);
  const updateThemeData = useThemeEditorStore((state) => state.updateThemeData);
  const setThemeData = useThemeEditorStore((state) => state.setThemeData);
  const clearCurrentTheme = useThemeEditorStore((state) => state.clearCurrentTheme);
  const markAsSaved = useThemeEditorStore((state) => state.markAsSaved);
  const setPreviewOverrides = useThemeEditorStore((state) => state.setPreviewOverrides);
  const clearPreviewOverrides = useThemeEditorStore((state) => state.clearPreviewOverrides);

  // Track save state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  // Undo/redo history
  const {
    undo: undoBase,
    redo: redoBase,
    canUndo,
    canRedo,
    clearHistory,
  } = useThemeEditorHistory();

  // Wrap undo/redo to clear preview first
  const undo = useCallback(() => {
    clearPreviewOverrides();
    undoBase();
  }, [clearPreviewOverrides, undoBase]);

  const redo = useCallback(() => {
    clearPreviewOverrides();
    redoBase();
  }, [clearPreviewOverrides, redoBase]);

  // Modal state for JSON editor
  const [jsonModalOpened, { open: openJsonModal, close: closeJsonModal }] = useDisclosure(false);

  const isWorking =
    queryThemeEditor.isPending || queryThemeEditor.isFetching || mutationUpdateTheme.isPending;

  // Sync server data to local store when query completes. In room mode the room delivers the
  // theme (see use-theme-room), so the REST data is not applied over it.
  useEffect(() => {
    if (queryThemeEditor.data && themeId && syncMode === "rest") {
      const serverData = queryThemeEditor.data.json as MantineThemeOverride | null;
      // Only update if this is a new theme or initial load
      if (currentThemeId !== themeId) {
        setCurrentTheme(themeId, serverData);
        clearHistory(); // Clear history when switching themes
      }
    }
  }, [queryThemeEditor.data, themeId, currentThemeId, setCurrentTheme, clearHistory, syncMode]);

  // Store refs for cleanup functions to avoid stale closures
  const cleanupRef = useRef({ clearCurrentTheme, clearHistory });
  useLayoutEffect(() => {
    cleanupRef.current = { clearCurrentTheme, clearHistory };
  });

  // Clear store when unmounting
  useEffect(() => {
    return () => {
      cleanupRef.current.clearCurrentTheme();
      cleanupRef.current.clearHistory();
    };
  }, []);

  // Effective theme data with preview overrides applied - memoized for performance
  const effectiveThemeData = useMemo(() => {
    if (!themeData) return null;
    if (!previewOverrides) return themeData;
    return deepMerge(
      themeData as Record<string, unknown>,
      previewOverrides as Record<string, unknown>,
    ) as MantineThemeOverride;
  }, [themeData, previewOverrides]);

  // Update theme locally only - does NOT sync to server
  // Server sync happens when user clicks Save button
  const updateTheme = useCallback(
    (
      updater:
        | Partial<MantineThemeOverride>
        | ((prev: MantineThemeOverride) => Partial<MantineThemeOverride>),
    ) => {
      // Update local store (for undo/redo)
      // This will set isDirty=true in the store
      updateThemeData(updater);
      // Clear any previous save error when making new changes
      setSaveError(false);
    },
    [updateThemeData],
  );

  // Replace the whole theme. Goes through the same store action as AI commits, so undo works.
  const replaceTheme = useCallback(
    (theme: MantineThemeOverride) => {
      setThemeData(theme);
      setSaveError(false);
    },
    [setThemeData],
  );

  // Save theme to server - called when user clicks Save button
  const saveTheme = useCallback(async () => {
    if (!isDirty || isSaving) return;

    // Room mode: changes are already sent. REST is the fallback once the room has been
    // unreachable for a while, because the user asked to save.
    const roomMode = useThemeEditorStore.getState().syncMode === "room";
    if (roomMode && !useCollabStore.getState().offlineLong) {
      notifications.show({ message: tCollab("saved.automatic"), color: "blue" });
      return;
    }

    setIsSaving(true);
    setSaveError(false);

    try {
      await mutationUpdateTheme.mutateAsync({ json: themeData });
      if (roomMode && themeId) session?.markRestSaved(`theme:${themeId}`);
      markAsSaved();
      clearHistory();

      notifications.show({
        title: t("saved"),
        message: t("themeSavedSuccessfully"),
        color: "green",
      });
    } catch (error) {
      setSaveError(true);
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("failedToSaveTheme"),
        color: "red",
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    isDirty,
    themeData,
    mutationUpdateTheme,
    isSaving,
    markAsSaved,
    clearHistory,
    t,
    tCollab,
    session,
    themeId,
  ]);

  // Preview functions - apply changes visually without committing
  const previewTheme = useCallback(
    (overrides: Partial<MantineThemeOverride>) => {
      setPreviewOverrides(overrides);
    },
    [setPreviewOverrides],
  );

  const clearPreview = useCallback(() => {
    clearPreviewOverrides();
  }, [clearPreviewOverrides]);

  // Register keyboard shortcuts
  useThemeEditorKeyboard({
    undo,
    redo,
    saveTheme,
    canUndo,
    canRedo,
    isDirty,
    isSaving,
  });

  // Expanded sections state
  const [expandedSections, setExpandedSections] = useState<ThemeSection[]>([...ALL_THEME_SECTIONS]);

  const toggleSection = useCallback((section: ThemeSection) => {
    setExpandedSections((prev) =>
      prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section],
    );
  }, []);

  const expandAll = useCallback(() => {
    setExpandedSections([...ALL_THEME_SECTIONS]);
  }, []);

  const collapseAll = useCallback(() => {
    setExpandedSections([]);
  }, []);

  const isExpanded = useCallback(
    (section: ThemeSection) => expandedSections.includes(section),
    [expandedSections],
  );

  return {
    // Query & mutation
    queryThemeEditor,
    mutationUpdateTheme,

    // Theme data
    themeData,
    effectiveThemeData,
    updateTheme,
    replaceTheme,
    saveTheme,
    isWorking,

    // Save state
    isDirty,
    isSaving,
    saveError,

    // Preview functions
    previewTheme,
    clearPreview,

    // Sections
    expandedSections,
    toggleSection,
    expandAll,
    collapseAll,
    isExpanded,

    // JSON modal
    jsonModalOpened,
    openJsonModal,
    closeJsonModal,

    // Undo/Redo
    undo,
    redo,
    canUndo,
    canRedo,
  };
}
