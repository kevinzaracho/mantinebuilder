/**
 * Hook for accessing theme editor actions in the menu
 *
 * This hook provides the state and actions needed by ThemeEditorMenu
 * without requiring the component to be inside the ThemeEditorContext.
 */

import { useCallback, useMemo } from "react";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { roomSavesAutomatically } from "@features/collab/save-mode";
import { useRoomSession } from "@features/collab/room-provider";
import { useThemeEditorHistory } from "@features/editor/theme/hooks/useThemeEditorHistory";
import { MutationUpdateTheme } from "@features/editor/theme/api/MutationUpdateTheme";
import { useMutationSetCurrentTheme } from "@features/projects/hooks/useCurrentTheme";
import { useQueryProjectDetails } from "@features/projects/api/queryProjectDetails";
import { openModalRenameTheme } from "@features/projects/components/openModalRenameTheme";
import { openModalDeleteTheme } from "@features/projects/components/openModalDeleteTheme";
import { GenericHistoryDrawer } from "@components/common/GenericHistoryPanel";
import {
  useQueryThemeHistory,
  useMutationRestoreThemeHistory,
} from "@features/editor/theme/api/historyApi";
import type { ThemeHistoryEntry } from "@shared/schemas";

interface UseThemeEditorMenuActionsProps {
  projectId: string;
  themeId: string;
  themeName: string;
  isLocalProject?: boolean;
}

export function useThemeEditorMenuActions({
  projectId,
  themeId,
  themeName,
  isLocalProject,
}: UseThemeEditorMenuActionsProps) {
  const { t: tCollab } = useTranslation("collab");
  const session = useRoomSession();

  // Get state from store
  const themeData = useThemeEditorStore((state) => state.themeData);
  const isDirty = useThemeEditorStore((state) => state.isDirty);
  const isSyncing = useThemeEditorStore((state) => state.isSyncing);
  const markAsSaved = useThemeEditorStore((state) => state.markAsSaved);

  // History (undo/redo)
  const { undo, redo, canUndo, canRedo } = useThemeEditorHistory();

  // Mutations
  const { mutationUpdateTheme } = MutationUpdateTheme();
  const { mutationSetCurrentTheme } = useMutationSetCurrentTheme();
  const { queryProjectDetails } = useQueryProjectDetails();

  // History drawer
  const [historyOpened, { open: openHistory, close: closeHistory }] = useDisclosure(false);

  // Derived state
  const isActiveTheme = queryProjectDetails.data?.currentTheme?.id === themeId;
  const isSaving = mutationUpdateTheme.isPending || isSyncing;
  const saveError = mutationUpdateTheme.error;

  // Actions
  const saveTheme = useCallback(async () => {
    if (!themeData || !themeId || isLocalProject) return;
    // The project room saves as you work (see features/collab/save-mode)
    if (roomSavesAutomatically(useThemeEditorStore.getState().syncMode)) {
      notifications.show({ message: tCollab("saved.automatic"), color: "blue" });
      return;
    }

    await mutationUpdateTheme.mutateAsync({
      json: themeData,
    });
    if (useThemeEditorStore.getState().syncMode === "room") {
      session?.markRestSaved(`theme:${themeId}`);
    }
    markAsSaved();
  }, [themeData, themeId, isLocalProject, mutationUpdateTheme, markAsSaved, session, tCollab]);

  const setAsActive = useCallback(() => {
    if (!projectId || !themeId) return;
    mutationSetCurrentTheme.mutate({ projectId, themeId });
  }, [projectId, themeId, mutationSetCurrentTheme]);

  const handleRename = useCallback(() => {
    openModalRenameTheme(themeId, themeName, projectId);
  }, [themeId, themeName, projectId]);

  const handleDelete = useCallback(() => {
    openModalDeleteTheme(themeId, themeName, projectId, isActiveTheme);
  }, [themeId, themeName, projectId, isActiveTheme]);

  // History drawer config
  const historyConfig = useMemo(
    () => ({
      entityId: themeId,
      entityIdField: "themeId" as const,
      useQuery: useQueryThemeHistory,
      useRestoreMutation: useMutationRestoreThemeHistory,
      createRestoreParams: (entityId: string, historyId: string) => ({
        themeId: entityId,
        historyId,
      }),
    }),
    [themeId],
  );

  // Return rendered JSX element instead of a component function to avoid
  // unmount/remount on every render of the consumer
  const historyDrawerElement = (
    <GenericHistoryDrawer<ThemeHistoryEntry, { themeId: string; historyId: string }>
      opened={historyOpened}
      onClose={closeHistory}
      config={historyConfig}
    />
  );

  return {
    // State
    isDirty,
    isSaving,
    saveError,
    isActiveTheme,
    canUndo,
    canRedo,
    historyOpened,
    // Actions
    saveTheme,
    undo,
    redo,
    setAsActive,
    handleRename,
    handleDelete,
    openHistory,
    closeHistory,
    // Elements
    historyDrawerElement,
  };
}
