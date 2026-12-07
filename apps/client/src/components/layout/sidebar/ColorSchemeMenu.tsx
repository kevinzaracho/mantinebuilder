/**
 * Color Scheme Menu
 *
 * Wrapper around the shared ColorSchemeMenu component
 * with i18n translations and hotkey enabled.
 */

import { ColorSchemeMenu as SharedColorSchemeMenu } from "@shared/components";
import { useTranslation } from "react-i18next";

export function ColorSchemeMenu() {
  const { t } = useTranslation("common");

  return (
    <SharedColorSchemeMenu
      enableHotkey
      translations={{
        colorScheme: t("colorScheme"),
        system: t("system"),
        light: t("light"),
        dark: t("dark"),
      }}
    />
  );
}
