/**
 * Picks the server or local theme state and returns the context value the whole theme editor
 * reads. One place decides what a viewer may change: writes become no-ops and the JSON editor
 * stays closed, so no control can bypass the read-only mode.
 */

import { useMemo } from "react";
import type { ThemeEditorContextValue } from "../context/ThemeEditorContext";
import { useLocalThemeEditorState } from "./useLocalThemeEditorState";
import { useThemeEditorState } from "./useThemeEditorState";
import { useThemeRoom } from "@features/collab/use-theme-room";

const noop = () => {};

export interface ThemeEditorWorkspace {
  value: ThemeEditorContextValue;
  jsonModal: { opened: boolean; close: () => void };
}

export function useThemeEditorWorkspace({
  projectId,
  themeId,
  isLocalProject,
  readOnly,
}: {
  projectId: string | undefined;
  themeId: string | undefined;
  isLocalProject: boolean;
  readOnly: boolean;
}): ThemeEditorWorkspace {
  const serverState = useThemeEditorState(isLocalProject ? undefined : themeId);
  const localState = useLocalThemeEditorState(
    isLocalProject ? projectId : undefined,
    isLocalProject ? themeId : undefined,
  );
  const state = isLocalProject ? localState : serverState;
  // Remote themes take their document from the project room while it is reachable.
  useThemeRoom({ enabled: !isLocalProject, themeId: themeId ?? null });

  const {
    queryThemeEditor,
    mutationUpdateTheme,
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
  } = state;

  const value = useMemo(
    (): ThemeEditorContextValue => ({
      themeId,
      themeData,
      effectiveThemeData,
      queryThemeEditor,
      mutationUpdateTheme,
      isWorking,
      readOnly,
      updateTheme: readOnly ? noop : updateTheme,
      replaceTheme: readOnly ? noop : replaceTheme,
      saveTheme,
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
      openJsonModal: readOnly ? noop : openJsonModal,
      undo,
      redo,
      canUndo,
      canRedo,
    }),
    [
      themeId,
      themeData,
      effectiveThemeData,
      queryThemeEditor,
      mutationUpdateTheme,
      isWorking,
      readOnly,
      updateTheme,
      replaceTheme,
      saveTheme,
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
      openJsonModal,
      undo,
      redo,
      canUndo,
      canRedo,
    ],
  );

  return useMemo(
    () => ({ value, jsonModal: { opened: jsonModalOpened, close: closeJsonModal } }),
    [value, jsonModalOpened, closeJsonModal],
  );
}
