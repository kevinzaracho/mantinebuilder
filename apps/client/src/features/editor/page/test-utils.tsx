import { MantineProvider } from "@mantine/core";
import { render, type RenderResult } from "@testing-library/react";
import { createInstance } from "i18next";
import type { ReactElement } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { MemoryRouter } from "react-router";
import enAi from "../../../../public/locales/en/ai.json";
import enCollab from "../../../../public/locales/en/collab.json";
import enEditor from "../../../../public/locales/en/editor.json";
import enExport from "../../../../public/locales/en/export.json";

/** An i18n instance with the real English strings, so tests query what users read. */
function createTestI18n() {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: "en",
    fallbackLng: "en",
    ns: ["editor", "collab", "ai", "export"],
    defaultNS: "editor",
    resources: {
      en: { editor: enEditor, collab: enCollab, ai: enAi, export: enExport },
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return instance;
}

const i18n = createTestI18n();

/** Renders with the providers the page editor needs: i18n, Mantine and a router. */
export function renderEditor(ui: ReactElement, path = "/"): RenderResult {
  return render(
    <I18nextProvider i18n={i18n}>
      <MantineProvider env="test">
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </MantineProvider>
    </I18nextProvider>,
  );
}
