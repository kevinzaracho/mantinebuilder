/**
 * Color Scheme Menu Component
 *
 * A reusable component for switching between light, dark, and auto color schemes.
 * Supports optional hotkeys and customizable translations.
 */

import {
  ActionIcon,
  Menu,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuTarget,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { IconBrightnessAuto, IconCheck, IconMoon, IconSunHigh } from "@tabler/icons-react";
import { useModeAnimation } from "../hooks/use-mode-animation";
import { useCallback } from "react";

/**
 * Translation strings for the ColorSchemeMenu
 */
export interface ColorSchemeTranslations {
  colorScheme: string;
  system: string;
  light: string;
  dark: string;
}

const DEFAULT_TRANSLATIONS: ColorSchemeTranslations = {
  colorScheme: "Color scheme",
  system: "System",
  light: "Light",
  dark: "Dark",
};

export interface ColorSchemeMenuProps {
  /** Enable Cmd/Ctrl+J hotkey to toggle theme */
  enableHotkey?: boolean;
  /** Custom translation strings */
  translations?: ColorSchemeTranslations;
  /** Color of the icon (e.g., "white" for transparent headers) */
  iconColor?: string;
}

export function ColorSchemeMenu({
  enableHotkey = false,
  translations = DEFAULT_TRANSLATIONS,
  iconColor,
}: ColorSchemeMenuProps) {
  const t = translations;
  const computedColorScheme = useComputedColorScheme(undefined, {
    getInitialValueInEffect: false,
  });

  const { ref: animationRef, setColorScheme } = useModeAnimation();
  const { colorScheme } = useMantineColorScheme();

  const handleToggle = useCallback(() => {
    // If currently on auto, switch to the opposite of computed scheme
    // If on light or dark, go back to auto
    if (colorScheme === "auto") {
      void setColorScheme(computedColorScheme === "dark" ? "light" : "dark");
    } else {
      void setColorScheme("auto");
    }
  }, [colorScheme, computedColorScheme, setColorScheme]);

  useHotkeys(
    enableHotkey
      ? [
          [
            "mod+J",
            (e) => {
              e.preventDefault();
              handleToggle();
            },
          ],
        ]
      : [],
    [],
    true,
  );

  return (
    <Menu withArrow>
      <MenuTarget>
        <Tooltip label={t.colorScheme}>
          <ActionIcon variant="subtle" color={iconColor ?? "default"} ref={animationRef}>
            {computedColorScheme === "light" ? (
              <IconSunHigh size="1.25rem" />
            ) : (
              <IconMoon size="1.25rem" />
            )}
          </ActionIcon>
        </Tooltip>
      </MenuTarget>

      <MenuDropdown>
        <MenuLabel>{t.colorScheme}</MenuLabel>

        <MenuItem
          closeMenuOnClick={false}
          onClick={() => setColorScheme("auto")}
          leftSection={<IconBrightnessAuto size="1rem" />}
          rightSection={<IconCheck size="1rem" opacity={colorScheme === "auto" ? 1 : 0} />}
        >
          {t.system}
        </MenuItem>

        <MenuItem
          closeMenuOnClick={false}
          onClick={() => setColorScheme("light")}
          leftSection={<IconSunHigh size="1rem" />}
          rightSection={<IconCheck size="1rem" opacity={colorScheme === "light" ? 1 : 0} />}
        >
          {t.light}
        </MenuItem>

        <MenuItem
          closeMenuOnClick={false}
          onClick={() => setColorScheme("dark")}
          leftSection={<IconMoon size="1rem" />}
          rightSection={<IconCheck size="1rem" opacity={colorScheme === "dark" ? 1 : 0} />}
        >
          {t.dark}
        </MenuItem>
      </MenuDropdown>
    </Menu>
  );
}
