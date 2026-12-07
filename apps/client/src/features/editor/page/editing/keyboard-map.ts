/**
 * The page editor's keyboard map. Pure: a key stroke becomes an action name, and the editor runs
 * the action. Keys pressed inside the canvas iframe arrive as the same stroke (the canvas forwards
 * them), so one table serves both. "mod" is Cmd on macOS and Ctrl elsewhere.
 */

export type EditorAction =
  | "undo"
  | "redo"
  | "save"
  | "delete"
  | "duplicate"
  | "copy"
  | "cut"
  | "paste"
  | "escape"
  | "enter"
  | "selectPrevious"
  | "selectNext"
  | "selectParent"
  | "selectFirstChild"
  | "moveUp"
  | "moveDown"
  | "wrapGroup"
  | "unwrap"
  | "zoomIn"
  | "zoomOut"
  | "zoomReset"
  | "zoomFit"
  | "pan"
  | "panEnd"
  | "togglePanels"
  | "toggleAi";

export interface KeyStroke {
  key: string;
  code?: string | undefined;
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
  shiftKey?: boolean | undefined;
  altKey?: boolean | undefined;
}

/** Actions that change the page. A viewer's editor does not run them. */
const EDIT_ACTIONS = new Set<EditorAction>([
  "undo",
  "redo",
  "delete",
  "duplicate",
  "cut",
  "paste",
  "wrapGroup",
  "unwrap",
  "moveUp",
  "moveDown",
]);

export function isEditAction(action: EditorAction): boolean {
  return EDIT_ACTIONS.has(action);
}

/** The modifier of the platform: Cmd on macOS, Ctrl elsewhere. */
export function hasPlatformMod(stroke: KeyStroke, mac: boolean): boolean {
  return mac ? stroke.metaKey === true : stroke.ctrlKey === true;
}

/** Whether the stroke has the other modifier of the platform (Ctrl on macOS, Cmd elsewhere). */
function hasOtherMod(stroke: KeyStroke, mac: boolean): boolean {
  return mac ? stroke.ctrlKey === true : stroke.metaKey === true;
}

/** Keys are compared in lower case, so Shift+letter still matches the letter. */
function normalizeKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key;
}

function isSpace(stroke: KeyStroke): boolean {
  return stroke.key === " " || stroke.key === "Spacebar" || stroke.code === "Space";
}

function isDigitOne(stroke: KeyStroke): boolean {
  return stroke.key === "1" || stroke.code === "Digit1";
}

/**
 * The action for a key press (`phase` "down") or release ("up"), or null when the key does nothing
 * in the editor. Only the space bar has a release action (ends the pan mode).
 */
export function editorActionFor(
  stroke: KeyStroke,
  options: { mac: boolean; phase?: "down" | "up" },
): EditorAction | null {
  const { mac, phase = "down" } = options;
  if (isSpace(stroke)) {
    if (hasPlatformMod(stroke, mac) || hasOtherMod(stroke, mac) || stroke.altKey) return null;
    return phase === "up" ? "panEnd" : "pan";
  }
  if (phase === "up") return null;

  const key = normalizeKey(stroke.key);
  const mod = hasPlatformMod(stroke, mac);
  const shift = stroke.shiftKey === true;
  const alt = stroke.altKey === true;

  if (hasOtherMod(stroke, mac)) return null;

  if (mod) {
    if (alt) return null;
    switch (key) {
      case "z":
        return shift ? "redo" : "undo";
      case "y":
        return shift ? null : "redo";
      case "s":
        return shift ? null : "save";
      case "d":
        return shift ? null : "duplicate";
      case "c":
        return shift ? null : "copy";
      case "x":
        return shift ? null : "cut";
      case "v":
        return shift ? null : "paste";
      case "g":
        return shift ? "unwrap" : "wrapGroup";
      case "=":
      case "+":
        return "zoomIn";
      case "-":
      case "_":
        return "zoomOut";
      case "0":
        return shift ? null : "zoomReset";
      case "\\":
        return shift ? null : "togglePanels";
      case "j":
        return shift ? null : "toggleAi";
      default:
        return null;
    }
  }

  if (alt) {
    if (shift) return null;
    if (stroke.key === "ArrowUp") return "moveUp";
    if (stroke.key === "ArrowDown") return "moveDown";
    return null;
  }

  if (shift) {
    return isDigitOne(stroke) ? "zoomFit" : null;
  }

  switch (key) {
    case "Delete":
    case "Backspace":
      return "delete";
    case "Escape":
    case "Esc":
      return "escape";
    case "Enter":
      return "enter";
    case "ArrowUp":
      return "selectPrevious";
    case "ArrowDown":
      return "selectNext";
    case "ArrowLeft":
      return "selectParent";
    case "ArrowRight":
      return "selectFirstChild";
    default:
      return null;
  }
}

/** Human-readable shortcut for a menu hint: "⌘Z" on macOS, "Ctrl+Z" elsewhere. */
export function shortcutLabel(
  keys: { mod?: boolean; shift?: boolean; alt?: boolean; key: string },
  mac: boolean,
): string {
  const parts: string[] = [];
  if (keys.mod) parts.push(mac ? "⌘" : "Ctrl");
  if (keys.alt) parts.push(mac ? "⌥" : "Alt");
  if (keys.shift) parts.push(mac ? "⇧" : "Shift");
  parts.push(keys.key);
  return mac ? parts.join("") : parts.join("+");
}

/**
 * The shortcuts of the page editor, for menus and the shortcuts sheet.
 * TODO(U1): the shortcuts sheet should read this list from the shortcuts registry once it lands.
 */
export const EDITOR_SHORTCUTS: ReadonlyArray<{
  action: EditorAction;
  keys: { mod?: boolean; shift?: boolean; alt?: boolean; key: string };
}> = [
  { action: "undo", keys: { mod: true, key: "Z" } },
  { action: "redo", keys: { mod: true, shift: true, key: "Z" } },
  { action: "save", keys: { mod: true, key: "S" } },
  { action: "duplicate", keys: { mod: true, key: "D" } },
  { action: "copy", keys: { mod: true, key: "C" } },
  { action: "cut", keys: { mod: true, key: "X" } },
  { action: "paste", keys: { mod: true, key: "V" } },
  { action: "delete", keys: { key: "Delete" } },
  { action: "wrapGroup", keys: { mod: true, key: "G" } },
  { action: "unwrap", keys: { mod: true, shift: true, key: "G" } },
  { action: "escape", keys: { key: "Esc" } },
  { action: "enter", keys: { key: "Enter" } },
  { action: "selectPrevious", keys: { key: "↑" } },
  { action: "selectNext", keys: { key: "↓" } },
  { action: "selectParent", keys: { key: "←" } },
  { action: "selectFirstChild", keys: { key: "→" } },
  { action: "moveUp", keys: { alt: true, key: "↑" } },
  { action: "moveDown", keys: { alt: true, key: "↓" } },
  { action: "zoomIn", keys: { mod: true, key: "+" } },
  { action: "zoomOut", keys: { mod: true, key: "−" } },
  { action: "zoomReset", keys: { mod: true, key: "0" } },
  { action: "zoomFit", keys: { shift: true, key: "1" } },
  { action: "pan", keys: { key: "Space" } },
  { action: "togglePanels", keys: { mod: true, key: "\\" } },
  { action: "toggleAi", keys: { mod: true, key: "J" } },
];
