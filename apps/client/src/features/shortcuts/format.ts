/**
 * Pure helpers for keyboard shortcuts: parsing Mantine-style key strings ("mod+shift+z") and turning
 * them into the labels a person reads on their platform (⌘⇧Z on macOS, Ctrl+Shift+Z elsewhere).
 */

export type ShortcutPlatform = "mac" | "other";

const MAC_LABELS: Record<string, string> = {
  mod: "⌘",
  meta: "⌘",
  cmd: "⌘",
  ctrl: "⌃",
  control: "⌃",
  shift: "⇧",
  alt: "⌥",
  option: "⌥",
  enter: "↩",
  escape: "Esc",
  esc: "Esc",
  backspace: "⌫",
  delete: "Del",
  space: "Space",
  tab: "Tab",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
};

const OTHER_LABELS: Record<string, string> = {
  mod: "Ctrl",
  meta: "Win",
  cmd: "Ctrl",
  ctrl: "Ctrl",
  control: "Ctrl",
  shift: "Shift",
  alt: "Alt",
  option: "Alt",
  enter: "Enter",
  escape: "Esc",
  esc: "Esc",
  backspace: "Backspace",
  delete: "Delete",
  space: "Space",
  tab: "Tab",
  arrowup: "Up",
  arrowdown: "Down",
  arrowleft: "Left",
  arrowright: "Right",
};

/** Splits "mod+shift+z" into ["mod", "shift", "z"]. Empty parts are dropped. */
export function parseShortcut(keys: string): string[] {
  return keys
    .split("+")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/** One display label per key of the combination, for the platform. */
export function shortcutLabels(keys: string, platform: ShortcutPlatform): string[] {
  const table = platform === "mac" ? MAC_LABELS : OTHER_LABELS;
  return parseShortcut(keys).map((part) => {
    const lower = part.toLowerCase();
    const named = table[lower];
    if (named) return named;
    // Letters and symbols ("z", "?") read best in capitals; longer words are capitalized.
    if (part.length === 1) return part.toUpperCase();
    return part.charAt(0).toUpperCase() + part.slice(1);
  });
}

/** macOS and iOS get the symbol labels, everything else the words. */
export function detectShortcutPlatform(
  nav: { platform?: string; userAgent?: string } | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator,
): ShortcutPlatform {
  const source = `${nav?.platform ?? ""} ${nav?.userAgent ?? ""}`;
  return /Mac|iPhone|iPad|iPod/i.test(source) ? "mac" : "other";
}

/** True when a key event comes from a place where typing is expected, so single-key shortcuts must
 * stay out of the way. */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== "string") return false;
  const element = target as HTMLElement;
  const tag = element.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    element.isContentEditable === true ||
    element.getAttribute("role") === "textbox"
  );
}
