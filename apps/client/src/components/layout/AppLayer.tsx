/**
 * App-wide UI that lives above every screen: the command palette (Mod+K) and the keyboard
 * shortcuts sheet (`?`). Mounted once by the Mantine provider, inside the router.
 */

import { CommandPalette } from "@features/command-palette/CommandPalette";
import { GlobalShortcuts } from "@features/shortcuts/ShortcutsSheet";

export function AppLayer() {
  return (
    <>
      <GlobalShortcuts />
      <CommandPalette />
    </>
  );
}
