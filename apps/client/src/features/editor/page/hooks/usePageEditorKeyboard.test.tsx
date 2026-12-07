import { describe, it, expect, beforeEach, vi } from "vite-plus/test";
import { renderHook, act } from "@testing-library/react";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useAiConversationStore } from "@features/ai/store/ai-conversation-store";
import { useCanvasViewStore, DEFAULT_FRAME_WIDTH } from "../layout/canvas-view-store";
import { useEditorLayoutStore } from "../layout/editor-layout-store";
import { serializeNode } from "../editing/clipboard";
import { usePageEditorKeyboard, type PageEditorKeyboardOptions } from "./usePageEditorKeyboard";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Stack(1) > [Text(2)], Box(3) at the root
const nodes: PageNode[] = [
  { id: ID(1), type: "Stack", children: [{ id: ID(2), type: "Text", props: { children: "Hi" } }] },
  { id: ID(3), type: "Box" },
];

function options(overrides: Partial<PageEditorKeyboardOptions> = {}): PageEditorKeyboardOptions {
  return {
    undo: vi.fn<() => void>(),
    redo: vi.fn<() => void>(),
    savePage: vi.fn<() => void>(),
    canUndo: true,
    canRedo: false,
    isDirty: false,
    isSaving: false,
    readOnly: false,
    ...overrides,
  };
}

/** A key press on the page (the platform modifier is Ctrl in jsdom, which is not a Mac) */
function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(event);
  return event;
}

function seed() {
  usePageEditorStore.getState().clearCurrentPage();
  usePageEditorStore.getState().setCurrentPage("page-1", "Page", nodes);
}

const rootIds = () => usePageEditorStore.getState().nodesJson.map((node) => node.id);

describe("usePageEditorKeyboard", () => {
  beforeEach(() => {
    localStorage.clear();
    seed();
    usePageEditorStore.getState().selectNode(null);
    useCanvasViewStore.setState({
      containerWidth: 1000,
      containerHeight: 600,
      frameWidth: DEFAULT_FRAME_WIDTH,
      zoom: 1,
      panX: 0,
      fitted: true,
      panning: false,
      contextMenu: null,
      textEdit: null,
    });
    useEditorLayoutStore.setState({ leftOpen: true, rightOpen: true });
    useAiConversationStore.setState({ panelTab: "inspector", focusRequest: 0 });
  });

  it("deletes the selected node with Delete and Backspace", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(3));
    press("Delete");
    expect(rootIds()).toEqual([ID(1)]);
    usePageEditorStore.getState().selectNode(ID(1));
    press("Backspace");
    expect(rootIds()).toEqual([]);
  });

  it("does not delete while the user types in a field", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(3));
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();
    const event = new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    input.remove();
    expect(rootIds()).toHaveLength(2);
  });

  it("walks the selection with the arrow keys", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    press("ArrowDown");
    expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(1));
    press("ArrowRight");
    expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(2));
    press("ArrowLeft");
    expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(1));
    press("ArrowUp");
    expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(1));
  });

  it("escape selects the parent, then clears the selection", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(2));
    press("Escape");
    expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(1));
    press("Escape");
    expect(usePageEditorStore.getState().selectedNodeId).toBeNull();
  });

  it("runs undo and redo, and saves when the page is dirty", () => {
    const opts = options({ isDirty: true });
    renderHook(() => usePageEditorKeyboard(opts));
    press("z", { ctrlKey: true });
    expect(opts.undo).toHaveBeenCalledTimes(1);
    press("s", { ctrlKey: true });
    expect(opts.savePage).toHaveBeenCalledTimes(1);
  });

  it("duplicates the selection with Mod+D and selects the copy", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(3));
    press("d", { ctrlKey: true });
    expect(rootIds()).toHaveLength(3);
    expect(usePageEditorStore.getState().selectedNodeId).not.toBe(ID(3));
  });

  it("zooms with Mod+= and Mod+-, resets with Mod+0 and fits with Shift+1", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    press("=", { ctrlKey: true });
    expect(useCanvasViewStore.getState().zoom).toBe(1.25);
    press("-", { ctrlKey: true });
    expect(useCanvasViewStore.getState().zoom).toBe(1);
    press("0", { ctrlKey: true });
    expect(useCanvasViewStore.getState().zoom).toBe(1);
    press("!", { code: "Digit1", shiftKey: true });
    expect(useCanvasViewStore.getState().zoom).toBeLessThan(1);
  });

  it("holds the pan mode while Space is down, and not on a button", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    press(" ");
    expect(useCanvasViewStore.getState().panning).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    expect(useCanvasViewStore.getState().panning).toBe(false);

    const button = document.createElement("button");
    document.body.appendChild(button);
    button.focus();
    button.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    button.remove();
    expect(useCanvasViewStore.getState().panning).toBe(false);
  });

  it("toggles both panels with Mod+\\ and opens the AI tab with Mod+J", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    press("\\", { ctrlKey: true });
    expect(useEditorLayoutStore.getState().leftOpen).toBe(false);
    expect(useEditorLayoutStore.getState().rightOpen).toBe(false);

    press("j", { ctrlKey: true });
    expect(useEditorLayoutStore.getState().rightOpen).toBe(true);
    expect(useAiConversationStore.getState().panelTab).toBe("ai");
  });

  it("leaves Mod+K alone: the command palette owns it", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    const event = press("k", { ctrlKey: true });
    expect(event.defaultPrevented).toBe(false);
    expect(useAiConversationStore.getState().panelTab).toBe("inspector");
  });

  it("changes nothing in read-only mode, but still moves the selection", () => {
    renderHook(() => usePageEditorKeyboard(options({ readOnly: true, isDirty: true })));
    usePageEditorStore.getState().selectNode(ID(3));
    press("Delete");
    press("d", { ctrlKey: true });
    expect(rootIds()).toHaveLength(2);

    // Tree order is Stack, Text, Box: the node above Box is its previous sibling's child, Text
    press("ArrowUp");
    expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(2));
  });

  it("does nothing while a modal dialog is open", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);
    renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(3));
    press("Delete");
    dialog.remove();
    expect(rootIds()).toHaveLength(2);
  });

  it("copies the selected node as clipboard text, and pastes it back with fresh ids", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(3));

    const copy = new Event("copy", { cancelable: true });
    const setData = vi.fn<(format: string, data: string) => void>();
    Object.defineProperty(copy, "clipboardData", { value: { setData } });
    document.dispatchEvent(copy);
    expect(copy.defaultPrevented).toBe(true);
    const text = setData.mock.calls[0]?.[1] as string;
    expect(text).toBe(serializeNode(nodes[1]!));

    const paste = new Event("paste", { cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: { getData: () => text } });
    document.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(true);
    // The selection is a Box, a container: the copy goes inside it, as its last child
    const box = usePageEditorStore.getState().getNodeById(ID(3));
    expect(box?.children).toHaveLength(1);
    expect(box?.children?.[0]?.id).not.toBe(ID(3));
    expect(rootIds()).toHaveLength(2);
  });

  it("ignores pasted text that is not one of our nodes", () => {
    renderHook(() => usePageEditorKeyboard(options()));
    const paste = new Event("paste", { cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: { getData: () => "hello" } });
    document.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(false);
    expect(rootIds()).toHaveLength(2);
  });

  it("runs the canvas's forwarded keys and clipboard the same way", () => {
    const { result } = renderHook(() => usePageEditorKeyboard(options()));
    usePageEditorStore.getState().selectNode(ID(3));
    act(() => {
      result.current.canvasKeyDown({
        key: "Delete",
        code: "Delete",
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        altKey: false,
      });
    });
    expect(rootIds()).toEqual([ID(1)]);

    act(() => {
      result.current.canvasClipboard("paste", serializeNode(nodes[1]!));
    });
    expect(rootIds()).toHaveLength(2);
  });
});
