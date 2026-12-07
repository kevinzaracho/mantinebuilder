import React, { useContext } from "react";
import { ActionIcon, Tooltip } from "@mantine/core";
import { IconSun, IconMoon } from "@tabler/icons-react";
import { ColorSchemeContext } from "../../contexts/colorSchemeContext";

/**
 * Swizzled Docusaurus ColorModeToggle.
 * Replaces the default toggle with a Mantine ActionIcon.
 *
 * Docusaurus calls this component in its navbar automatically
 * when colorMode.disableSwitch is false.
 */
export default function ColorModeToggle(): React.ReactElement {
  const { colorScheme, toggleColorScheme } = useContext(ColorSchemeContext);
  const isDark = colorScheme === "dark";

  return (
    <Tooltip label={isDark ? "Light mode" : "Dark mode"} position="bottom">
      <ActionIcon
        onClick={toggleColorScheme}
        variant="default"
        size="lg"
        radius="md"
        aria-label="Toggle color scheme"
      >
        {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
      </ActionIcon>
    </Tooltip>
  );
}
