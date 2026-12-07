/**
 * Shortcuts the app handles today, declared once so the sheet lists them. Features that add their
 * own shortcuts declare them next to the handler with `useRegisterShortcuts`.
 */

import type { ShortcutDefinition } from "./registry";

export const GLOBAL_SHORTCUTS: ShortcutDefinition[] = [
  { id: "global.palette", area: "global", keys: "mod+k", label: "shortcuts.items.palette" },
  { id: "global.shortcuts", area: "global", keys: "?", label: "shortcuts.items.shortcuts" },
  { id: "global.colorScheme", area: "global", keys: "mod+j", label: "shortcuts.items.colorScheme" },
];

export const EDITOR_SHORTCUTS: ShortcutDefinition[] = [
  { id: "editor.undo", area: "editor", keys: "mod+z", label: "shortcuts.items.undo" },
  { id: "editor.redo", area: "editor", keys: "mod+shift+z", label: "shortcuts.items.redo" },
  { id: "editor.save", area: "editor", keys: "mod+s", label: "shortcuts.items.save" },
  { id: "editor.delete", area: "editor", keys: "delete", label: "shortcuts.items.delete" },
  { id: "editor.export", area: "editor", keys: "mod+e", label: "shortcuts.items.export" },
  { id: "editor.outline", area: "editor", keys: "shift+d", label: "shortcuts.items.outline" },
];

export const BUILT_IN_SHORTCUTS: ShortcutDefinition[] = [...GLOBAL_SHORTCUTS, ...EDITOR_SHORTCUTS];
