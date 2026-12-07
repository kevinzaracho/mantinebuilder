/**
 * Keyboard shortcuts hook for the Theme Editor
 *
 * Registers global keyboard shortcuts for common editor actions:
 * - Ctrl/Cmd+Z: Undo
 * - Ctrl/Cmd+Shift+Z: Redo
 * - Ctrl/Cmd+S: Save
 */

import { useHotkeys } from "@mantine/hooks";
import { useCallback } from "react";

interface UseThemeEditorKeyboardOptions {
  /** Undo function from history hook */
  undo: () => void;
  /** Redo function from history hook */
  redo: () => void;
  /** Save function to persist changes to server */
  saveTheme: () => Promise<void>;
  /** Whether there are changes to undo */
  canUndo: boolean;
  /** Whether there are changes to redo */
  canRedo: boolean;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Whether save is in progress */
  isSaving: boolean;
}

/**
 * Hook to register keyboard shortcuts for the theme editor
 */
export function useThemeEditorKeyboard({
  undo,
  redo,
  saveTheme,
  canUndo,
  canRedo,
  isDirty,
  isSaving,
}: UseThemeEditorKeyboardOptions) {
  const handleUndo = useCallback(
    (event: KeyboardEvent) => {
      event.preventDefault();
      if (canUndo) {
        undo();
      }
    },
    [canUndo, undo],
  );

  const handleRedo = useCallback(
    (event: KeyboardEvent) => {
      event.preventDefault();
      if (canRedo) {
        redo();
      }
    },
    [canRedo, redo],
  );

  const handleSave = useCallback(
    (event: KeyboardEvent) => {
      event.preventDefault();
      if (isDirty && !isSaving) {
        void saveTheme();
      }
    },
    [isDirty, isSaving, saveTheme],
  );

  useHotkeys(
    [
      // Undo: Ctrl/Cmd+Z
      ["mod+z", handleUndo],
      // Redo: Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y
      ["mod+shift+z", handleRedo],
      ["mod+y", handleRedo],
      // Save: Ctrl/Cmd+S
      ["mod+s", handleSave],
    ],
    [],
    true, // Enable in all elements
  );
}
