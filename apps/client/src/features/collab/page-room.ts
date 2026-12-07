/**
 * The page editor store as a room document: the page doc is `{ nodes, settings.canvas }`, where
 * `nodes` is the node tree and the canvas background is the only setting.
 */

import {
  applyPageOp,
  diffPageDoc,
  normalizePageDoc,
  rebaseSnapshots,
  type PageDoc,
  type PageNode,
  type PageOp,
  type PageSettings,
} from "@mantinebuilder/collab";
import {
  usePageEditorStore,
  type TrackedPageEditorState,
} from "@features/pages/store/pageEditorStore";
import type { DocStoreAdapter } from "./doc-binding";

/** Same default as the page editor store (its constant is not exported) */
const DEFAULT_CANVAS_BACKGROUND = "var(--mantine-color-body)";

export function backgroundOf(settings: PageSettings | undefined | null): string {
  return settings?.canvas?.backgroundColor ?? DEFAULT_CANVAS_BACKGROUND;
}

export function pageDocOf(nodes: PageNode[], backgroundColor: string): PageDoc {
  return { nodes, settings: { canvas: { backgroundColor } } };
}

export interface PageAdapterOptions {
  pageId: string;
  /** Page name for the first load (the room doc has none) */
  getName: () => string;
  canEdit: () => boolean;
  onDeleted: () => void;
}

/** Runs `write` without recording it in the undo history. */
export function withoutHistory(write: () => void): void {
  const temporal = usePageEditorStore.temporal.getState();
  temporal.pause();
  try {
    write();
  } finally {
    temporal.resume();
  }
}

export function createPageAdapter(options: PageAdapterOptions): DocStoreAdapter<PageDoc, PageOp> {
  const store = usePageEditorStore;

  return {
    apply: applyPageOp,
    diff: (before, after) => diffPageDoc(before, after),
    // Settings are always present: the store always has a canvas background
    normalize: (doc) =>
      normalizePageDoc({
        nodes: doc.nodes,
        settings: { canvas: { backgroundColor: backgroundOf(doc.settings) } },
      }),
    read: () => {
      const state = store.getState();
      return pageDocOf(state.nodesJson, state.canvasSettings.backgroundColor);
    },
    write: (doc, first) => {
      const backgroundColor = backgroundOf(doc.settings);
      withoutHistory(() => {
        if (first) {
          store.getState().loadRoomPage({
            id: options.pageId,
            name: options.getName(),
            nodes: doc.nodes,
            backgroundColor,
          });
        } else {
          store.getState().applyRoomPage(doc.nodes, backgroundColor);
        }
      });
      if (first) store.temporal.getState().clear();
    },
    observe: (listener) =>
      store.subscribe((state, previous) => {
        if (
          state.nodesJson !== previous.nodesJson ||
          state.canvasSettings !== previous.canvasSettings
        ) {
          listener();
        }
      }),
    rebase: (ops) => {
      const temporal = store.temporal;
      const rebaseState = (
        snapshot: Partial<TrackedPageEditorState>,
      ): Partial<TrackedPageEditorState> => {
        if (!snapshot.nodesJson) return snapshot;
        const [doc] = rebaseSnapshots(
          [
            pageDocOf(
              snapshot.nodesJson,
              snapshot.canvasSettings?.backgroundColor ?? DEFAULT_CANVAS_BACKGROUND,
            ),
          ],
          ops,
          applyPageOp,
        );
        if (!doc) return snapshot;
        return {
          ...snapshot,
          nodesJson: doc.nodes,
          canvasSettings: { backgroundColor: backgroundOf(doc.settings) },
        };
      };
      const current = temporal.getState();
      temporal.setState({
        pastStates: current.pastStates.map(rebaseState),
        futureStates: current.futureStates.map(rebaseState),
      });
    },
    canEdit: options.canEdit,
    onLocalSynced: () => store.getState().setDirty(false),
    onDeleted: options.onDeleted,
  };
}
