import { createTheme, DEFAULT_THEME, mergeMantineTheme } from "@mantine/core";

/**
 * Mantine Builder's chrome theme: the look of the app's own UI (start page, sidebars, menus, dialogs).
 * The user's project theme applies only inside canvases and previews, so the chrome never changes
 * with the project. The brand primary is the logo blue (Mantine `blue`), radius `md`, compact.
 *
 * `closeLabel` names every close button (dialogs, notifications, drawers) in the UI language, so
 * icon-only close buttons are announced by screen readers. The provider passes the translated word.
 */
export function createChromeTheme(closeLabel: string) {
  return mergeMantineTheme(
    DEFAULT_THEME,
    createTheme({
      primaryColor: "blue",
      defaultRadius: "md",
      cursorType: "pointer",
      focusRing: "auto",
      // Mantine's own transitions (menus, modals, drawers) are cut when the OS asks for less motion.
      respectReducedMotion: true,
      components: {
        Button: { defaultProps: { radius: "md" } },
        Card: { defaultProps: { radius: "md" } },
        Paper: { defaultProps: { radius: "md" } },
        Modal: { defaultProps: { radius: "md", centered: true } },
        CloseButton: { defaultProps: { "aria-label": closeLabel } },
      },
    }),
  );
}
