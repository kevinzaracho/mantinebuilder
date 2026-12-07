import { describe, it, expect } from "vite-plus/test";
import {
  EDITOR_SHORTCUTS,
  editorActionFor,
  isEditAction,
  shortcutLabel,
  type KeyStroke,
} from "./keyboard-map";

const mac = (stroke: KeyStroke) => editorActionFor(stroke, { mac: true });
const other = (stroke: KeyStroke) => editorActionFor(stroke, { mac: false });

describe("editorActionFor with the platform modifier", () => {
  it("uses Cmd on macOS and Ctrl elsewhere", () => {
    expect(mac({ key: "z", metaKey: true })).toBe("undo");
    expect(mac({ key: "z", ctrlKey: true })).toBeNull();
    expect(other({ key: "z", ctrlKey: true })).toBe("undo");
    expect(other({ key: "z", metaKey: true })).toBeNull();
  });

  it("maps redo, save, duplicate and clipboard keys", () => {
    expect(other({ key: "Z", ctrlKey: true, shiftKey: true })).toBe("redo");
    expect(other({ key: "y", ctrlKey: true })).toBe("redo");
    expect(other({ key: "s", ctrlKey: true })).toBe("save");
    expect(other({ key: "d", ctrlKey: true })).toBe("duplicate");
    expect(other({ key: "c", ctrlKey: true })).toBe("copy");
    expect(other({ key: "x", ctrlKey: true })).toBe("cut");
    expect(other({ key: "v", ctrlKey: true })).toBe("paste");
  });

  it("maps wrap and unwrap with and without Shift", () => {
    expect(other({ key: "g", ctrlKey: true })).toBe("wrapGroup");
    expect(other({ key: "G", ctrlKey: true, shiftKey: true })).toBe("unwrap");
  });

  it("maps zoom and the panel and AI toggles", () => {
    expect(other({ key: "=", ctrlKey: true })).toBe("zoomIn");
    expect(other({ key: "+", ctrlKey: true, shiftKey: true })).toBe("zoomIn");
    expect(other({ key: "-", ctrlKey: true })).toBe("zoomOut");
    expect(other({ key: "0", ctrlKey: true })).toBe("zoomReset");
    expect(other({ key: "\\", ctrlKey: true })).toBe("togglePanels");
    expect(other({ key: "j", ctrlKey: true })).toBe("toggleAi");
    // Mod+K belongs to the command palette, which is not this map's job
    expect(other({ key: "k", ctrlKey: true })).toBeNull();
  });

  it("does nothing with the other modifier held", () => {
    expect(mac({ key: "d", metaKey: true, ctrlKey: true })).toBeNull();
    expect(other({ key: "d", ctrlKey: true, altKey: true })).toBeNull();
  });
});

describe("editorActionFor without a modifier", () => {
  it("maps Delete and Backspace, Escape, Enter and the arrows", () => {
    expect(other({ key: "Delete" })).toBe("delete");
    expect(other({ key: "Backspace" })).toBe("delete");
    expect(other({ key: "Escape" })).toBe("escape");
    expect(other({ key: "Enter" })).toBe("enter");
    expect(other({ key: "ArrowUp" })).toBe("selectPrevious");
    expect(other({ key: "ArrowDown" })).toBe("selectNext");
    expect(other({ key: "ArrowLeft" })).toBe("selectParent");
    expect(other({ key: "ArrowRight" })).toBe("selectFirstChild");
  });

  it("maps Shift+1 to fit, by key or by code", () => {
    expect(other({ key: "!", code: "Digit1", shiftKey: true })).toBe("zoomFit");
    expect(other({ key: "1", shiftKey: true })).toBe("zoomFit");
    expect(other({ key: "1" })).toBeNull();
  });

  it("maps Alt+arrows to moving the node", () => {
    expect(other({ key: "ArrowUp", altKey: true })).toBe("moveUp");
    expect(other({ key: "ArrowDown", altKey: true })).toBe("moveDown");
  });

  it("maps the space bar to pan while held", () => {
    expect(other({ key: " " })).toBe("pan");
    expect(editorActionFor({ key: " " }, { mac: false, phase: "up" })).toBe("panEnd");
    expect(editorActionFor({ key: "a" }, { mac: false, phase: "up" })).toBeNull();
  });

  it("ignores plain letters", () => {
    expect(other({ key: "a" })).toBeNull();
  });
});

describe("isEditAction", () => {
  it("flags the actions that change the page", () => {
    expect(isEditAction("delete")).toBe(true);
    expect(isEditAction("paste")).toBe(true);
    expect(isEditAction("copy")).toBe(false);
    expect(isEditAction("zoomIn")).toBe(false);
    expect(isEditAction("selectNext")).toBe(false);
  });
});

describe("shortcutLabel", () => {
  it("shows the platform's modifier", () => {
    expect(shortcutLabel({ mod: true, key: "Z" }, true)).toBe("⌘Z");
    expect(shortcutLabel({ mod: true, shift: true, key: "Z" }, false)).toBe("Ctrl+Shift+Z");
  });

  it("lists every shortcut once with a label", () => {
    const actions = EDITOR_SHORTCUTS.map((item) => item.action);
    expect(new Set(actions).size).toBe(actions.length);
  });
});
