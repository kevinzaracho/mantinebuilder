/**
 * What a run edits. The agent's tools read a page and theme and return ops; the environment applies
 * them. Two kinds exist: the editor stores (the user's open page or theme, so ops go through the
 * normal edit path and sync, undo and presence follow) and an in-memory draft (headless runs, and
 * the theme drawer, which previews before it commits).
 */

import {
  applyPageOps,
  applyThemeOps,
  isPageOp,
  isThemeOp,
  type AnyOp,
  type PageDoc,
  type ThemeDoc,
} from "@mantinebuilder/collab";
import type { Catalog, ToolRunEnvironment } from "@mantinebuilder/ai";
import type { UndoGroup } from "./undo-group";

export type { UndoGroup };

export interface EditorEnvironment extends ToolRunEnvironment {
  /** The document now, as an opaque value. Pass it back to `restore` or `changedSince`. */
  snapshot(): unknown;
  /** Puts a snapshot back as one change (it is tracked like a user edit, so it can be undone). */
  restore(snapshot: unknown): void;
  /** True when the document is no longer the snapshot. */
  changedSince(snapshot: unknown): boolean;
  /** Starts an undo group. Changes made until `close` are one undo step. */
  openUndoGroup(): UndoGroup;
}

export interface DraftState {
  page: PageDoc;
  theme: ThemeDoc;
}

export interface DraftEnvironment extends EditorEnvironment {
  /** The current draft, for committing it or reading the result. */
  state(): DraftState;
}

export function createDraftEnvironment(options: {
  catalog: Catalog;
  initial: DraftState;
  createId?: (() => string) | undefined;
}): DraftEnvironment {
  let current: DraftState = { page: options.initial.page, theme: options.initial.theme };
  const createId = options.createId ?? (() => crypto.randomUUID());
  return {
    catalog: options.catalog,
    createId,
    getState: () => current,
    applyOps(ops: AnyOp[]) {
      const pageOps = ops.filter(isPageOp);
      const themeOps = ops.filter(isThemeOp);
      // applyPageOps and applyThemeOps return the same object when nothing changed, so a no-op
      // tool call leaves the snapshot identical and records no undo step.
      const page = pageOps.length > 0 ? applyPageOps(current.page, pageOps) : current.page;
      const theme = themeOps.length > 0 ? applyThemeOps(current.theme, themeOps) : current.theme;
      if (page !== current.page || theme !== current.theme) {
        current = { page, theme };
      }
    },
    snapshot: () => current,
    restore(snapshot) {
      current = snapshot as DraftState;
    },
    changedSince: (snapshot) => current !== snapshot,
    openUndoGroup: () => ({ close: () => undefined }),
    state: () => current,
  };
}
