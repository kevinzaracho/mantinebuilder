/**
 * Shortcut registry: every feature declares the shortcuts it handles, and the shortcuts sheet (`?`)
 * lists whatever is registered, so the sheet cannot drift from the code.
 *
 *   const SHORTCUTS = [{ id: "editor.undo", area: "editor", keys: "mod+z", label: "shortcuts.items.undo" }];
 *   useRegisterShortcuts(SHORTCUTS);
 *
 * `label` is a key in the `common` namespace. Registration is reference-counted by owner, so two
 * mounted components can declare the same id without breaking each other when one unmounts.
 */

import { useEffect, useMemo } from "react";
import { create } from "zustand";

export const SHORTCUT_AREAS = ["global", "navigation", "editor"] as const;
export type ShortcutArea = (typeof SHORTCUT_AREAS)[number];

export interface ShortcutDefinition {
  /** Stable id, unique across the app (for example "editor.undo"). */
  id: string;
  area: ShortcutArea;
  /** Mantine hotkey syntax: "mod+k", "shift+d", "delete", "?". */
  keys: string;
  /** i18n key in the `common` namespace. */
  label: string;
}

interface Registration {
  owner: symbol;
  definitions: ShortcutDefinition[];
}

interface ShortcutRegistryState {
  registrations: Registration[];
  register: (definitions: ShortcutDefinition[]) => () => void;
}

export const useShortcutRegistry = create<ShortcutRegistryState>()((set) => ({
  registrations: [],
  register: (definitions) => {
    const owner = Symbol("shortcut-owner");
    set((state) => ({ registrations: [...state.registrations, { owner, definitions }] }));
    return () => {
      set((state) => ({
        registrations: state.registrations.filter((entry) => entry.owner !== owner),
      }));
    };
  },
}));

/** Flattens registrations into one list per id (the first registration wins) in area order. */
export function collectShortcuts(registrations: Registration[]): ShortcutDefinition[] {
  const seen = new Set<string>();
  const flat: ShortcutDefinition[] = [];
  for (const registration of registrations) {
    for (const definition of registration.definitions) {
      if (seen.has(definition.id)) continue;
      seen.add(definition.id);
      flat.push(definition);
    }
  }
  return flat.sort((a, b) => SHORTCUT_AREAS.indexOf(a.area) - SHORTCUT_AREAS.indexOf(b.area));
}

/** Every shortcut currently declared by a mounted feature. */
export function useRegisteredShortcuts(): ShortcutDefinition[] {
  const registrations = useShortcutRegistry((state) => state.registrations);
  return useMemo(() => collectShortcuts(registrations), [registrations]);
}

/** Declares shortcuts while the calling component is mounted. Pass a constant array. */
export function useRegisterShortcuts(definitions: ShortcutDefinition[]): void {
  const register = useShortcutRegistry((state) => state.register);
  useEffect(() => register(definitions), [definitions, register]);
}
