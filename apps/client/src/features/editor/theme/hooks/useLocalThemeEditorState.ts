import { useCallback, useEffect, useMemo, useState } from "react";
import { useDisclosure } from "@mantine/hooks";
import { MantineThemeOverride } from "@shared/schemas";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useQueryLocalTheme, useMutationUpdateLocalTheme } from "@lib/storage";
import { ALL_THEME_SECTIONS, ThemeSection } from "../types";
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

export function useLocalThemeEditorState(
  projectId: string | undefined,
  themeId: string | undefined,
) {
  const { t } = useTranslation("editor");

  // Use local storage query
  const queryThemeEditor = useQueryLocalTheme(projectId ?? null, themeId ?? null);
  const mutationUpdateLocalTheme = useMutationUpdateLocalTheme();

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
    queryThemeEditor.isPending || queryThemeEditor.isFetching || mutationUpdateLocalTheme.isPending;

  // Sync local storage data to store when query completes
  useEffect(() => {
    if (queryThemeEditor.data && themeId) {
      const localData = queryThemeEditor.data.json as MantineThemeOverride | null;
      // Only update if this is a new theme or initial load
      if (currentThemeId !== themeId) {
        setCurrentTheme(themeId, localData);
        clearHistory(); // Clear history when switching themes
      }
    }
  }, [queryThemeEditor.data, themeId, currentThemeId, setCurrentTheme, clearHistory]);

  // Clear store when unmounting
  useEffect(() => {
    return () => {
      clearCurrentTheme();
    };
  }, [clearCurrentTheme]);

  // Update theme in local store
  const updateTheme = useCallback(
    (
      updater:
        | Partial<MantineThemeOverride>
        | ((prev: MantineThemeOverride) => Partial<MantineThemeOverride>),
    ) => {
      clearPreviewOverrides();
      updateThemeData(updater);
    },
    [updateThemeData, clearPreviewOverrides],
  );

  // Replace the whole theme. Goes through the same store action as AI commits, so undo works.
  const replaceTheme = useCallback(
    (theme: MantineThemeOverride) => {
      clearPreviewOverrides();
      setThemeData(theme);
    },
    [setThemeData, clearPreviewOverrides],
  );

  // Save theme to local storage
  const saveTheme = useCallback(async () => {
    if (!isDirty || !themeData || isSaving || !projectId || !themeId) return;

    setIsSaving(true);
    setSaveError(false);

    try {
      await mutationUpdateLocalTheme.mutateAsync({
        projectId,
        themeId,
        data: { json: themeData },
      });

      markAsSaved();
      clearHistory();

      notifications.show({
        title: t("saved"),
        message: t("themeSavedSuccessfully"),
        color: "green",
      });
    } catch (error) {
      console.error("Error saving theme:", error);
      setSaveError(true);

      notifications.show({
        title: t("saveFailed"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    isDirty,
    themeData,
    isSaving,
    projectId,
    themeId,
    mutationUpdateLocalTheme,
    markAsSaved,
    clearHistory,
    t,
  ]);

  // Preview theme changes without committing
  const previewTheme = useCallback(
    (overrides: Partial<MantineThemeOverride>) => {
      setPreviewOverrides(overrides);
    },
    [setPreviewOverrides],
  );

  // Clear preview
  const clearPreview = useCallback(() => {
    clearPreviewOverrides();
  }, [clearPreviewOverrides]);

  // Compute effective theme data (with preview overrides)
  const effectiveThemeData = useMemo(() => {
    if (!themeData) return null;
    if (!previewOverrides) return themeData;
    return deepMerge(
      themeData as Record<string, unknown>,
      previewOverrides as Record<string, unknown>,
    ) as MantineThemeOverride;
  }, [themeData, previewOverrides]);

  // Section expansion state
  const [expandedSections, setExpandedSections] = useState<ThemeSection[]>(ALL_THEME_SECTIONS);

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

  // Enable keyboard shortcuts
  useThemeEditorKeyboard({
    undo,
    redo,
    saveTheme,
    canUndo,
    canRedo,
    isDirty,
    isSaving,
  });

  // Create a query-like object that mimics the server query structure
  const queryThemeEditorMock = useMemo(
    () => ({
      data: queryThemeEditor.data
        ? {
            id: queryThemeEditor.data.id,
            name: queryThemeEditor.data.name,
            json: queryThemeEditor.data.json,
            createdAt: queryThemeEditor.data.createdAt,
            updatedAt: queryThemeEditor.data.updatedAt,
          }
        : undefined,
      isPending: queryThemeEditor.isPending,
      isError: queryThemeEditor.isError,
      error: queryThemeEditor.error,
      isFetching: queryThemeEditor.isFetching,
      isRefetching: queryThemeEditor.isRefetching,
    }),
    [queryThemeEditor],
  );

  // Create a mutation-like object
  const mutationUpdateThemeMock = useMemo(
    () => ({
      mutateAsync: async ({ json }: { json: unknown }) => {
        if (!projectId || !themeId) throw new Error("Missing project or theme ID");
        return mutationUpdateLocalTheme.mutateAsync({
          projectId,
          themeId,
          data: { json: json as MantineThemeOverride },
        });
      },
      isPending: mutationUpdateLocalTheme.isPending,
    }),
    [projectId, themeId, mutationUpdateLocalTheme],
  );

  return {
    queryThemeEditor: queryThemeEditorMock,
    mutationUpdateTheme: mutationUpdateThemeMock,
    themeData,
    effectiveThemeData,
    updateTheme,
    replaceTheme,
    saveTheme,
    isWorking,
    isDirty,
    isSaving,
    saveError,
    previewTheme,
    clearPreview,
    expandedSections,
    toggleSection,
    expandAll,
    collapseAll,
    isExpanded,
    jsonModalOpened,
    openJsonModal,
    closeJsonModal,
    undo,
    redo,
    canUndo,
    canRedo,
  };
}
