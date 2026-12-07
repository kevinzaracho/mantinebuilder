import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import { createInstance } from "i18next";
import { useState, type ReactElement, type ReactNode } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import type { PageNode } from "@shared/schemas";
import en from "../../../public/locales/en/export.json";

/** An i18n instance with the real English `export` strings, so tests read what users read. */
function createTestI18n() {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: "en",
    fallbackLng: "en",
    ns: ["export"],
    defaultNS: "export",
    resources: { en: { export: en } },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return instance;
}

const i18n = createTestI18n();

function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <MantineProvider env="test">
      <QueryClientProvider client={client}>
        <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
      </QueryClientProvider>
    </MantineProvider>
  );
}

export function renderWithProviders(ui: ReactElement): RenderResult {
  return render(ui, { wrapper: Providers });
}

/** A small page: a title and a button. */
export const sampleNodes: PageNode[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    type: "Title",
    props: { children: "Hello export" },
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    type: "Button",
    props: { children: "Save" },
  },
];

/** Text of the code on screen, whether it is highlighted yet or still the plain fallback. */
export function visibleCode(): string {
  const root = document.body;
  const block = root.querySelector('[data-testid="export-plain-code"], pre code');
  return block?.textContent ?? "";
}
