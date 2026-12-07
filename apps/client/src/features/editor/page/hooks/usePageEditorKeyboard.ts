/**
 * The page editor's keyboard and clipboard, in one place. Keys reach it from the page (window
 * listeners) and from the canvas (forwarded by the iframe, because the iframe holds the focus when
 * the user clicked on the page). Copy, cut and paste use the browser's clipboard events, so they
 * work without a clipboard permission and never fight with text fields.
 *
 * The shortcuts themselves are in editing/keyboard-map.ts; what they do is in editing/run-action.ts.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { ForwardedKey } from "../iframe/IframeCanvas";
import { editorActionFor, type EditorAction, type KeyStroke } from "../editing/keyboard-map";
import { copySelectedText, deleteSelected, pasteText } from "../editing/commands";
import { runEditorAction, type EditorActionContext } from "../editing/run-action";

export interface PageEditorKeyboardOptions {
  undo: () => void;
  redo: () => void;
  savePage: () => void | Promise<void>;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  isSaving: boolean;
  /** Viewers and pages that are not loaded yet: keys do not change the page */
  readOnly: boolean;
}

/** What the canvas forwards to the editor */
export interface PageEditorKeyboard {
  canvasKeyDown: (key: ForwardedKey) => void;
  canvasKeyUp: (key: Pick<ForwardedKey, "key" | "code">) => void;
  canvasClipboard: (action: "cut" | "paste", text?: string) => void;
}

const IS_MAC =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function isButtonLike(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "BUTTON" || target.tagName === "A" || target.role === "button";
}

/** A modal dialog (export, share, a confirmation) owns the keyboard while it is open */
function modalIsOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}

function selectionHasText(): boolean {
  const selection = window.getSelection();
  return selection !== null && !selection.isCollapsed && selection.toString() !== "";
}

export function usePageEditorKeyboard(options: PageEditorKeyboardOptions): PageEditorKeyboard {
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const context = useCallback((): EditorActionContext => {
    const current = optionsRef.current;
    return {
      undo: current.undo,
      redo: current.redo,
      save: () => {
        void current.savePage();
      },
      canUndo: current.canUndo,
      canRedo: current.canRedo,
      isDirty: current.isDirty,
      isSaving: current.isSaving,
      readOnly: current.readOnly,
    };
  }, []);

  /** Runs the action of one stroke. True when the editor handled it. */
  const dispatch = useCallback(
    (stroke: KeyStroke, phase: "down" | "up", target: EventTarget | null): boolean => {
      if (modalIsOpen()) return false;
      const action: EditorAction | null = editorActionFor(stroke, { mac: IS_MAC, phase });
      if (!action) return false;
      // Space on a button is that button's key: it presses the button, it does not pan
      if (action === "pan" && isButtonLike(target)) return false;
      return runEditorAction(action, context());
    },
    [context],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditableTarget(event.target)) return;
      if (dispatch(event, "down", event.target)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      dispatch(event, "up", event.target);
    };
    const onCopy = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target) || selectionHasText() || modalIsOpen()) return;
      const text = copySelectedText();
      if (text === null || !event.clipboardData) return;
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
    };
    const onCut = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target) || selectionHasText() || modalIsOpen()) return;
      const text = copySelectedText();
      if (text === null || !event.clipboardData) return;
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
      if (!optionsRef.current.readOnly) deleteSelected();
    };
    const onPaste = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target) || modalIsOpen() || optionsRef.current.readOnly) return;
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (text !== "" && pasteText(text) !== null) event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
    };
  }, [dispatch]);

  return useMemo<PageEditorKeyboard>(
    () => ({
      canvasKeyDown: (key) => {
        dispatch(key, "down", null);
      },
      canvasKeyUp: (key) => {
        dispatch(key, "up", null);
      },
      canvasClipboard: (action, text) => {
        if (optionsRef.current.readOnly) return;
        if (action === "cut") {
          deleteSelected();
        } else if (text) {
          pasteText(text);
        }
      },
    }),
    [dispatch],
  );
}
