/**
 * Environments bound to the open editors. Ops are applied through the stores' actions (never by
 * replacing state), so the realtime sync middleware sees the same changes as a user edit.
 */

import {
  applyPageOps,
  isPageOp,
  type AnyOp,
  type PageDoc,
  type ThemeDoc,
} from "@mantinebuilder/collab";
import type { MantineThemeOverride } from "@shared/schemas";
import type { Catalog } from "@mantinebuilder/ai";
import {
  usePageEditorStore,
  type CanvasSettings,
  type TrackedPageEditorState,
} from "@features/pages/store/pageEditorStore";
import {
  useThemeEditorStore,
  type TrackedThemeEditorState,
} from "@features/editor/theme/store/themeEditorStore";
import type { EditorEnvironment } from "./environment";
import { openUndoGroup } from "./undo-group";

/** The canvas background the editor uses when the page sets none (see the page editor store). */
const DEFAULT_CANVAS_BACKGROUND = "var(--mantine-color-body)";

function settingsOf(canvas: CanvasSettings): PageDoc["settings"] {
  return { canvas: { backgroundColor: canvas.backgroundColor } };
}

function trackedPage(): TrackedPageEditorState {
  const state = usePageEditorStore.getState();
  return { nodesJson: state.nodesJson, canvasSettings: state.canvasSettings };
}

/**
 * The open page. The theme is read from `themeJson` (the project's current theme, fetched when the
 * run starts): the page editor does not hold the theme, and a page run cannot change it.
 */
export function createPageEditorEnvironment(options: {
  catalog: Catalog;
  themeJson: Record<string, unknown>;
  createId?: (() => string) | undefined;
}): EditorEnvironment {
  const theme: ThemeDoc = { json: options.themeJson };
  return {
    catalog: options.catalog,
    createId: options.createId ?? (() => crypto.randomUUID()),
    getState: () => {
      const state = usePageEditorStore.getState();
      return {
        page: { nodes: state.nodesJson, settings: settingsOf(state.canvasSettings) },
        theme,
      };
    },
    applyOps(ops: AnyOp[]) {
      const pageOps = ops.filter(isPageOp);
      if (pageOps.length === 0) return;
      const state = usePageEditorStore.getState();
      const next = applyPageOps(
        { nodes: state.nodesJson, settings: settingsOf(state.canvasSettings) },
        pageOps,
      );
      if (next.nodes !== state.nodesJson) {
        state.setNodesJson(next.nodes);
      }
      const background = next.settings?.canvas?.backgroundColor ?? DEFAULT_CANVAS_BACKGROUND;
      if (background !== state.canvasSettings.backgroundColor) {
        state.updateCanvasSettings({ backgroundColor: background });
      }
    },
    snapshot: () => trackedPage(),
    restore: restorePageSnapshot,
    changedSince(snapshot) {
      const saved = snapshot as TrackedPageEditorState;
      const state = usePageEditorStore.getState();
      return (
        state.nodesJson !== saved.nodesJson ||
        state.canvasSettings.backgroundColor !== saved.canvasSettings.backgroundColor
      );
    },
    openUndoGroup: () => openUndoGroup(usePageEditorStore.temporal, trackedPage),
  };
}

/** Puts a page snapshot back as one tracked change (used by "Undo this step"). */
export function restorePageSnapshot(snapshot: unknown): void {
  const saved = snapshot as TrackedPageEditorState;
  const state = usePageEditorStore.getState();
  state.setNodesJson(saved.nodesJson);
  // Only a real change of the background is written: a same-value update would still be a change.
  if (saved.canvasSettings.backgroundColor !== state.canvasSettings.backgroundColor) {
    state.updateCanvasSettings({ backgroundColor: saved.canvasSettings.backgroundColor });
  }
}

/**
 * Commits a theme the drawer previewed: one undo step, the same as a whole AI run. Clears the
 * preview in the same step, so the editor shows the committed theme.
 */
export function commitThemeDraft(json: Record<string, unknown>): void {
  const group = openUndoGroup(useThemeEditorStore.temporal, trackedTheme);
  const store = useThemeEditorStore.getState();
  store.clearPreviewOverrides();
  store.setThemeData(json as MantineThemeOverride);
  group.close(true);
}

function trackedTheme(): TrackedThemeEditorState {
  return { themeData: useThemeEditorStore.getState().themeData };
}
