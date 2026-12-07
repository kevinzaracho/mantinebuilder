import React, { useEffect, useState, useCallback } from "react";
import { MantineProvider, createTheme, type MantineColorScheme } from "@mantine/core";
import { ColorSchemeContext } from "../contexts/colorSchemeContext";

/**
 * Mantine theme for Mantine Builder Docs.
 * Uses the same tokens as the main app for visual consistency.
 */
const theme = createTheme({
  primaryColor: "blue",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"',
  fontFamilyMonospace:
    'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
  defaultRadius: "md",
  cursorType: "pointer",
  headings: {
    fontWeight: "700",
  },
});

const COLOR_SCHEME_KEY = "mantinebuilder-docs-color-scheme";

function getInitialColorScheme(): MantineColorScheme {
  if (typeof window === "undefined") return "dark";
  const stored = localStorage.getItem(COLOR_SCHEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Syncs Mantine's color scheme with Docusaurus's data attributes.
 */
function syncDocusaurus(scheme: MantineColorScheme) {
  if (typeof document === "undefined") return;
  const resolved =
    scheme === "auto"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : scheme;

  // Docusaurus uses data-theme on <html>
  document.documentElement.setAttribute("data-theme", resolved);
  // Mantine uses data-mantine-color-scheme on <html>
  document.documentElement.setAttribute("data-mantine-color-scheme", resolved);
}

export default function Root({ children }: { children: React.ReactNode }) {
  const [colorScheme, setColorScheme] = useState<MantineColorScheme>(getInitialColorScheme);

  const toggleColorScheme = useCallback(() => {
    setColorScheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem(COLOR_SCHEME_KEY, next);
      syncDocusaurus(next);
      return next;
    });
  }, []);

  useEffect(() => {
    syncDocusaurus(colorScheme);
  }, [colorScheme]);

  return (
    <ColorSchemeContext.Provider value={{ colorScheme, toggleColorScheme }}>
      <MantineProvider
        theme={theme}
        defaultColorScheme={colorScheme}
        forceColorScheme={colorScheme === "auto" ? undefined : colorScheme}
      >
        {children}
      </MantineProvider>
    </ColorSchemeContext.Provider>
  );
}
