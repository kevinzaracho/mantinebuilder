/**
 * Test helpers for the theme editor: real English and Spanish strings, the providers the app mounts,
 * and a fake theme context whose writes are spies.
 */

import { MantineProvider } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { render, type RenderResult } from "@testing-library/react";
import i18next, { type i18n } from "i18next";
import type { ReactNode } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { vi } from "vite-plus/test";
import type { MantineThemeOverride } from "@shared/schemas";
import enEditor from "../../../../../public/locales/en/editor.json";
import enThemeEditor from "../../../../../public/locales/en/themeEditor.json";
import esThemeEditor from "../../../../../public/locales/es/themeEditor.json";
import { ThemeEditorProvider } from "../context/ThemeEditorProvider";
import type { ThemeEditorContextValue } from "../context/ThemeEditorContext";
import { ALL_THEME_SECTIONS } from "../types";
import { themeWithDefaults } from "../lib/theme-io";

export const themeTestI18n: i18n = i18next.createInstance();
void themeTestI18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  defaultNS: "themeEditor",
  ns: ["themeEditor", "editor"],
  resources: {
    en: { themeEditor: enThemeEditor, editor: enEditor },
    es: { themeEditor: esThemeEditor, editor: enEditor },
  },
  interpolation: { escapeValue: false },
  initAsync: false,
});

/** A theme context with spies for every write. Override any field per test. */
export function makeThemeContext(
  overrides: Partial<ThemeEditorContextValue> = {},
  themeOverride: MantineThemeOverride = {},
): ThemeEditorContextValue {
  const themeData = themeWithDefaults(themeOverride);
  return {
    themeId: "theme-1",
    themeData,
    effectiveThemeData: themeData,
    queryThemeEditor: {
      data: { name: "Ocean", json: themeData },
      isPending: false,
      isError: false,
      error: null,
      isFetching: false,
      isRefetching: false,
    },
    mutationUpdateTheme: {
      mutateAsync: vi.fn<() => Promise<unknown>>(async () => ({})),
      isPending: false,
    },
    isWorking: false,
    readOnly: false,
    updateTheme: vi.fn<ThemeEditorContextValue["updateTheme"]>(),
    replaceTheme: vi.fn<ThemeEditorContextValue["replaceTheme"]>(),
    saveTheme: vi.fn<() => Promise<void>>(async () => {}),
    isDirty: false,
    isSaving: false,
    saveError: false,
    previewTheme: vi.fn<ThemeEditorContextValue["previewTheme"]>(),
    clearPreview: vi.fn<() => void>(),
    expandedSections: ALL_THEME_SECTIONS,
    toggleSection: vi.fn<ThemeEditorContextValue["toggleSection"]>(),
    expandAll: vi.fn<() => void>(),
    collapseAll: vi.fn<() => void>(),
    isExpanded: () => true,
    openJsonModal: vi.fn<() => void>(),
    undo: vi.fn<() => void>(),
    redo: vi.fn<() => void>(),
    canUndo: false,
    canRedo: false,
    ...overrides,
  };
}

/** Renders with i18n, Mantine, modals, notifications and the theme context. */
export function renderWithTheme(
  ui: ReactNode,
  context: ThemeEditorContextValue = makeThemeContext(),
): RenderResult & { context: ThemeEditorContextValue } {
  const result = render(
    <I18nextProvider i18n={themeTestI18n}>
      <MantineProvider env="test">
        <ModalsProvider>
          <Notifications />
          <ThemeEditorProvider value={context}>{ui}</ThemeEditorProvider>
        </ModalsProvider>
      </MantineProvider>
    </I18nextProvider>,
  );
  return Object.assign(result, { context });
}
