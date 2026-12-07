/**
 * Inline text editing on the canvas: a contenteditable box over the text being edited, with the
 * text's own typography, so the change is seen where it will be. Enter saves, Escape cancels, and
 * leaving the box saves. It lives in the frame's stage, so it zooms with the page.
 */

import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { TextEdit } from "./canvas-view-store";

export interface InlineTextEditorProps {
  edit: TextEdit;
  /** The text to start from */
  initialText: string;
  /** Background the box paints over the text it covers */
  background: string;
  onCommit: (text: string) => void;
  onCancel: () => void;
}

export function InlineTextEditor({
  edit,
  initialText,
  background,
  onCommit,
  onCancel,
}: InlineTextEditorProps) {
  const { t } = useTranslation("editor");
  const ref = useRef<HTMLDivElement>(null);
  /** Set once the edit has ended, so the blur that follows does not save twice */
  const doneRef = useRef(false);
  /** The text at mount: later renders must not reset what is being typed */
  const startText = useRef(initialText);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.textContent = startText.current;
    element.focus();
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, []);

  const finish = (save: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (save) {
      onCommit(ref.current?.textContent ?? "");
    } else {
      onCancel();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Typing belongs to the box: the editor's shortcuts do not see these keys
    event.stopPropagation();
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  };

  const style: CSSProperties = {
    position: "absolute",
    left: edit.rect.left,
    top: edit.rect.top,
    minWidth: edit.rect.width,
    minHeight: edit.rect.height,
    boxSizing: "border-box",
    padding: `${edit.style.paddingTop} ${edit.style.paddingRight} ${edit.style.paddingBottom} ${edit.style.paddingLeft}`,
    fontFamily: edit.style.fontFamily,
    fontSize: edit.style.fontSize,
    fontWeight: edit.style.fontWeight,
    fontStyle: edit.style.fontStyle,
    lineHeight: edit.style.lineHeight,
    letterSpacing: edit.style.letterSpacing,
    textAlign: edit.style.textAlign as CSSProperties["textAlign"],
    textTransform: edit.style.textTransform as CSSProperties["textTransform"],
    color: edit.style.color,
    borderRadius: edit.style.borderRadius,
    background,
    outline: "2px solid var(--mantine-color-blue-6)",
    outlineOffset: 2,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    caretColor: edit.style.color,
    cursor: "text",
    zIndex: 20,
  };

  return (
    <div
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="textbox"
      tabIndex={0}
      aria-multiline="false"
      aria-label={t("stage.inlineEdit")}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-testid="inline-text-editor"
      style={style}
      onKeyDown={onKeyDown}
      onBlur={() => finish(true)}
    />
  );
}
