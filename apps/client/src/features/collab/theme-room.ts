/**
 * The theme editor store as a room document: the theme doc is `{ json }`, the Mantine theme
 * override. The editor works on the theme merged with the serializable defaults, so the room
 * is compared in that form too (the room keeps only what users changed).
 */

import {
  applyThemeOp,
  diffThemeDoc,
  rebaseSnapshots,
  type ThemeDoc,
  type ThemeOp,
} from "@mantinebuilder/collab";
import type { MantineThemeOverride } from "@shared/schemas";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import { deepMerge } from "@lib/utils/deep-merge";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import type { DocStoreAdapter } from "./doc-binding";

/** Runs `write` without recording it in the theme undo history. */
function withoutThemeHistory(write: () => void): void {
  const temporal = useThemeEditorStore.temporal.getState();
  temporal.pause();
  try {
    write();
  } finally {
    temporal.resume();
  }
}

export function normalizeThemeJson(
  json: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  return deepMerge({ ...DEFAULT_THEME_SERIALIZABLE }, { ...json }) as Record<string, unknown>;
}

export interface ThemeAdapterOptions {
  themeId: string;
  canEdit: () => boolean;
  onDeleted: () => void;
}

export function createThemeAdapter(
  options: ThemeAdapterOptions,
): DocStoreAdapter<ThemeDoc, ThemeOp> {
  const store = useThemeEditorStore;

  return {
    apply: applyThemeOp,
    diff: (before, after) => diffThemeDoc(before, after),
    normalize: (doc) => ({ json: normalizeThemeJson(doc.json) }),
    read: () => ({ json: (store.getState().themeData ?? {}) as Record<string, unknown> }),
    write: (doc, first) => {
      const json = doc.json as MantineThemeOverride;
      withoutThemeHistory(() => {
        if (first) store.getState().loadRoomTheme(options.themeId, json);
        else store.getState().applyRoomTheme(json);
      });
      if (first) store.temporal.getState().clear();
    },
    observe: (listener) =>
      store.subscribe((state, previous) => {
        if (state.themeData !== previous.themeData) listener();
      }),
    rebase: (ops) => {
      const temporal = store.temporal;
      const rebaseState = (snapshot: { themeData?: MantineThemeOverride | null }) => {
        if (!snapshot.themeData) return snapshot;
        const [doc] = rebaseSnapshots(
          [{ json: snapshot.themeData as Record<string, unknown> }],
          ops,
          applyThemeOp,
        );
        return { ...snapshot, themeData: (doc?.json ?? null) as MantineThemeOverride | null };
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
