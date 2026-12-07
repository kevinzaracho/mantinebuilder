/**
 * A pane that renders with one theme and one color scheme, without touching the page's own theme.
 *
 * Mantine writes its CSS variables to `:root` by default, and a forced color scheme writes to the
 * root element too. Both are redirected here: the variables are scoped to this pane's attribute,
 * and the scheme attribute is set on the pane itself. The editor chrome keeps the Mantine Builder theme.
 */

import { Box, MantineProvider, type MantineColorSchemeManager } from "@mantine/core";
import { useId, useRef, type ReactNode } from "react";

type Scheme = "light" | "dark";

/** A fixed scheme that never reads or writes localStorage, so panes do not fight the app setting. */
function fixedSchemeManager(scheme: Scheme): MantineColorSchemeManager {
  return {
    get: () => scheme,
    set: () => {},
    subscribe: () => {},
    unsubscribe: () => {},
    clear: () => {},
  };
}

const MANAGERS: Record<Scheme, MantineColorSchemeManager> = {
  light: fixedSchemeManager("light"),
  dark: fixedSchemeManager("dark"),
};

interface ThemeScopeProps {
  // Mantine's own theme type, as returned by usePreviewMantineTheme.
  theme: Parameters<typeof MantineProvider>[0]["theme"];
  scheme: Scheme;
  label: string;
  children: ReactNode;
}

export function ThemeScope({ theme, scheme, label, children }: ThemeScopeProps) {
  const scopeId = useId();
  const scopeRef = useRef<HTMLDivElement>(null);

  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme={scheme}
      forceColorScheme={scheme}
      colorSchemeManager={MANAGERS[scheme]}
      cssVariablesSelector={`[data-theme-scope="${scopeId}"]`}
      withGlobalClasses={false}
      getRootElement={() => scopeRef.current ?? undefined}
    >
      <Box
        component="section"
        ref={scopeRef}
        aria-label={label}
        data-theme-scope={scopeId}
        data-mantine-color-scheme={scheme}
        style={{
          colorScheme: scheme,
          backgroundColor: "var(--mantine-color-body)",
          color: "var(--mantine-color-text)",
          borderRadius: "var(--mantine-radius-md)",
          border: "1px solid var(--mantine-color-default-border)",
          padding: "var(--mantine-spacing-md)",
          minWidth: 0,
        }}
      >
        {children}
      </Box>
    </MantineProvider>
  );
}
