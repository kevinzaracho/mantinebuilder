import React from "react";
import type { MantineColorScheme } from "@mantine/core";

/**
 * Shared context for color scheme state.
 * Used by Root.tsx (provider) and ColorSchemeToggle.tsx (consumer).
 */
export const ColorSchemeContext = React.createContext<{
  colorScheme: MantineColorScheme;
  toggleColorScheme: () => void;
}>({
  colorScheme: "dark",
  toggleColorScheme: () => {},
});
