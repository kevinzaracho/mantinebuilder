import { ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { PageEditorContext, PageEditorContextValue } from "./PageEditorContext";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { usePageEditorHistory } from "@features/pages/store/usePageEditorHistory";
import { usePageEditorKeyboard } from "../hooks/usePageEditorKeyboard";
import { notifications } from "@mantine/notifications";
import type { PageNode, PageSettings } from "@shared/schemas";
import type { PageEditorStorageStrategy } from "./types";
import { useCollabStore } from "@features/collab/collab-store";

/**
 * Normalize nodesJson to always be an array
 * Handles migration from old format (single PageNode) to new format (PageNode[])
 */
function normalizeNodesJson(nodesJson: unknown): PageNode[] {
  if (!nodesJson) return [];
  if (Array.isArray(nodesJson)) return nodesJson;
  // Old format: single PageNode object - wrap in array
  if (typeof nodesJson === "object" && "id" in nodesJson && "type" in nodesJson) {
    return [nodesJson as PageNode];
  }
  return [];
}

/** How long the editor waits after the last change before storing a local page. */
export const AUTOSAVE_DELAY_MS = 800;

interface PageEditorProviderBaseProps {
  children: ReactNode;
  pageId: string;
  projectId: string;
  storage: PageEditorStorageStrategy;
  /** Room mode: a REST save took the whole page (the room drops the ops it had pending) */
  onRestSaved?: () => void;
}

/**
 * Base Page Editor Provider that works with any storage strategy
 * This consolidates the shared logic between server and local providers
 */
export function PageEditorProviderBase({
  children,
  pageId,
  projectId,
  storage,
  onRestSaved,
}: PageEditorProviderBaseProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation("collab");
  const { t: tEditor } = useTranslation("editor");

  const store = usePageEditorStore();
  const syncMode = usePageEditorStore((s) => s.syncMode);
  const onRestSavedRef = useRef(onRestSaved);
  useLayoutEffect(() => {
    onRestSavedRef.current = onRestSaved;
  });

  // Undo/Redo functionality
  const { undo, redo, canUndo, canRedo, clearHistory } = usePageEditorHistory();

  // Refs for stable callbacks used in effects
  const storeRef = useRef(store);
  const clearHistoryRef = useRef(clearHistory);
  const setSearchParamsRef = useRef(setSearchParams);
  // Point the refs at the latest values after every commit, before effects run
  useLayoutEffect(() => {
    storeRef.current = store;
    clearHistoryRef.current = clearHistory;
    setSearchParamsRef.current = setSearchParams;
  });

  const storageRef = useRef(storage);
  useLayoutEffect(() => {
    storageRef.current = storage;
  });
  const autosave = storage.autosave === true;

  // Extract the specific param to avoid re-running effect on every URL change
  const nodeParamFromUrl = searchParams.get("node");

  // The page this editor loaded last. An autosaved page comes back from storage after each save;
  // loading it again would only reset the undo history.
  const loadedPageIdRef = useRef<string | null>(null);

  // Load page data into store when query completes. In room mode the room delivers the page
  // (see use-page-room), so REST data is only used when the page is in REST mode.
  useEffect(() => {
    if (storage.query.data && syncMode === "rest") {
      if (autosave && loadedPageIdRef.current === storage.query.data.id) {
        if (storeRef.current.currentPageName !== storage.query.data.name) {
          usePageEditorStore.setState({ currentPageName: storage.query.data.name });
        }
        return;
      }
      loadedPageIdRef.current = storage.query.data.id;
      storeRef.current.setCurrentPage(
        storage.query.data.id,
        storage.query.data.name,
        normalizeNodesJson(storage.query.data.nodesJson),
        storage.query.data.settings as PageSettings | null | undefined,
      );

      // Clear undo/redo history after loading page
      clearHistoryRef.current();

      // Restore selected node from URL if present
      if (nodeParamFromUrl) {
        const nodeExists = storeRef.current.getNodeById(nodeParamFromUrl);
        if (nodeExists) {
          storeRef.current.selectNode(nodeParamFromUrl);
        } else {
          // Node doesn't exist, clean up URL
          setSearchParamsRef.current(
            (prev) => {
              prev.delete("node");
              return prev;
            },
            { replace: true },
          );
        }
      }
    }
  }, [storage.query.data, nodeParamFromUrl, syncMode, autosave]);

  // Sync selectedNodeId to URL
  useEffect(() => {
    if (store.selectedNodeId !== nodeParamFromUrl) {
      setSearchParamsRef.current(
        (prev) => {
          if (store.selectedNodeId) {
            prev.set("node", store.selectedNodeId);
          } else {
            prev.delete("node");
          }
          // Preserve local=true if using local storage strategy
          if (storage.preserveLocalParam && !prev.has("local")) {
            prev.set("local", "true");
          }
          return prev;
        },
        { replace: true },
      );
    }
  }, [store.selectedNodeId, nodeParamFromUrl, storage.preserveLocalParam]);

  // Leaving a local page (or switching to another one) stores what the delay had not stored yet,
  // so the start page and the next visit see it. The draft keeps it if this save fails.
  useEffect(() => {
    return () => {
      const current = storageRef.current;
      const state = usePageEditorStore.getState();
      if (!current.autosave || !pageId || state.currentPageId !== pageId) return;
      if (state.syncMode !== "rest" || !state.isDirty) return;
      void current
        .savePage({
          pageId,
          projectId,
          nodesJson: state.nodesJson,
          settings: state.getPageSettings(),
        })
        .catch(() => undefined);
    };
  }, [pageId, projectId]);

  // Clear store on unmount
  useEffect(() => {
    return () => {
      storeRef.current.clearCurrentPage();
    };
  }, []);

  // Stores the page as it is now without touching the undo history. A change made while the save
  // runs stays unsaved, so the next autosave stores it.
  const failedNodesRef = useRef<PageNode[] | null>(null);
  const autosavePage = useCallback(async () => {
    if (!pageId) return;
    const state = usePageEditorStore.getState();
    const { nodesJson, canvasSettings } = state;
    state.setSaving(true);
    state.setSaveError(false);
    try {
      await storage.savePage({
        pageId,
        projectId,
        nodesJson,
        settings: state.getPageSettings(),
      });
      failedNodesRef.current = null;
      const latest = usePageEditorStore.getState();
      if (latest.nodesJson === nodesJson && latest.canvasSettings === canvasSettings) {
        latest.markAsSaved();
        latest.clearDraft();
      }
    } catch {
      failedNodesRef.current = nodesJson;
      usePageEditorStore.getState().setSaveError(true);
      notifications.show({ message: tEditor("layout.saveFailed"), color: "red" });
    } finally {
      usePageEditorStore.getState().setSaving(false);
    }
  }, [pageId, projectId, storage, tEditor]);
  const autosavePageRef = useRef(autosavePage);
  useLayoutEffect(() => {
    autosavePageRef.current = autosavePage;
  });

  useEffect(() => {
    if (!autosave || syncMode !== "rest" || !store.isDirty || store.isSaving) return;
    // A failed save is retried with the next change, not in a loop
    if (store.saveError && failedNodesRef.current === store.nodesJson) return;
    const timer = window.setTimeout(() => void autosavePageRef.current(), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [
    autosave,
    syncMode,
    store.isDirty,
    store.isSaving,
    store.saveError,
    store.nodesJson,
    store.canvasSettings,
  ]);

  const savePage = useCallback(async () => {
    if (!pageId) return;

    // Local pages store themselves; asking to save stores what is still pending right away.
    if (storageRef.current.autosave) {
      if (usePageEditorStore.getState().isDirty) await autosavePageRef.current();
      if (!usePageEditorStore.getState().saveError) {
        notifications.show({ message: t("saved.automatic"), color: "blue" });
      }
      return;
    }

    // Room mode: every change is already sent. REST is only the fallback for a room that has
    // been unreachable for a while (the user asked to save, so the changes must be stored now).
    const roomMode = storeRef.current.syncMode === "room";
    if (roomMode && !useCollabStore.getState().offlineLong) {
      notifications.show({ message: t("saved.automatic"), color: "blue" });
      return;
    }

    storeRef.current.setSaving(true);
    storeRef.current.setSaveError(false);

    try {
      await storage.savePage({
        pageId,
        projectId,
        nodesJson: storeRef.current.nodesJson,
        settings: storeRef.current.getPageSettings(),
      });
      if (roomMode) onRestSavedRef.current?.();

      storeRef.current.markAsSaved();
      storeRef.current.clearDraft();
      clearHistoryRef.current();

      notifications.show({
        title: "Saved",
        message: "Page saved successfully",
        color: "green",
      });
    } catch (error) {
      storeRef.current.setSaveError(true);
      notifications.show({
        title: "Error",
        message: error instanceof Error ? error.message : "Failed to save page",
        color: "red",
      });
    } finally {
      storeRef.current.setSaving(false);
    }
  }, [pageId, projectId, storage, t]);

  // A viewer cannot change the page, nothing can change it before the room delivers it, and the
  // preview shows it as it is
  const viewer = useCollabStore((s) => s.self?.role === "viewer");
  const readOnly = viewer || store.isPreviewMode || (syncMode === "room" && !store.roomLoaded);

  // Keyboard and clipboard: the page's own keys and the keys the canvas forwards
  const keyboard = usePageEditorKeyboard({
    undo,
    redo,
    savePage,
    canUndo,
    canRedo,
    isDirty: store.isDirty,
    isSaving: store.isSaving,
    readOnly,
  });

  // Memoize context value to prevent unnecessary re-renders
  // Actions are stable references from Zustand, so they don't need to be in deps
  const contextValue = useMemo<PageEditorContextValue>(
    () => ({
      readOnly,
      keyboard,
      pageId,
      pageName: store.currentPageName,
      projectId,
      nodesJson: store.nodesJson,
      selectedNodeId: store.selectedNodeId,
      outlinedNodeId: store.outlinedNodeId,
      isDirty: store.isDirty,
      isSaving: store.isSaving,
      saveError: store.saveError,
      canUndo,
      canRedo,
      selectNode: store.selectNode,
      setOutlinedNode: store.setOutlinedNode,
      updateNodeProps: store.updateNodeProps,
      updateNodeMeta: store.updateNodeMeta,
      addNode: store.addNode,
      removeNode: store.removeNode,
      moveNode: store.moveNode,
      duplicateNode: store.duplicateNode,
      toggleNodeVisibility: store.toggleNodeVisibility,
      getNodeIndex: store.getNodeIndex,
      getNodeSiblings: store.getNodeSiblings,
      getNodeById: store.getNodeById,
      getParentNode: store.getParentNode,
      savePage,
      undo,
      redo,
      setPreviewProps: store.setPreviewProps,
      clearPreviewProps: store.clearPreviewProps,
      // Include loading/error state from storage query
      isLoading: storage.query.isPending,
      isError: storage.query.isError,
      error: storage.query.error,
    }),
    [
      readOnly,
      keyboard,
      pageId,
      projectId,
      store.currentPageName,
      store.nodesJson,
      store.selectedNodeId,
      store.outlinedNodeId,
      store.isDirty,
      store.isSaving,
      store.saveError,
      canUndo,
      canRedo,
      savePage,
      undo,
      redo,
      storage.query.isPending,
      storage.query.isError,
      storage.query.error,
      // Actions are stable - included for completeness
      store.selectNode,
      store.setOutlinedNode,
      store.updateNodeProps,
      store.updateNodeMeta,
      store.addNode,
      store.removeNode,
      store.moveNode,
      store.duplicateNode,
      store.toggleNodeVisibility,
      store.getNodeIndex,
      store.getNodeSiblings,
      store.getNodeById,
      store.getParentNode,
      store.setPreviewProps,
      store.clearPreviewProps,
    ],
  );

  return <PageEditorContext.Provider value={contextValue}>{children}</PageEditorContext.Provider>;
}
