/**
 * Renders a screen the way the app does (Mantine, i18n, query client, router) with the real
 * English strings, so tests read what a person reads.
 */

import { MantineProvider } from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance, type i18n } from "i18next";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import enAuth from "../../public/locales/en/auth.json";
import enCommon from "../../public/locales/en/common.json";
import esAuth from "../../public/locales/es/auth.json";
import esCommon from "../../public/locales/es/common.json";

export function createTestI18n(language: "en" | "es" = "en"): i18n {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: "en",
    ns: ["common", "auth"],
    defaultNS: "auth",
    interpolation: { escapeValue: false },
    resources: {
      en: { auth: enAuth, common: enCommon },
      es: { auth: esAuth, common: esCommon },
    },
    initAsync: false,
  });
  return instance;
}

/** Shows where the router currently is, for "navigates to ..." assertions. */
function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

interface RenderScreenOptions {
  /** Route pattern the screen is mounted on. */
  path: string;
  /** URL to open (defaults to `path`). */
  entry?: string;
  language?: "en" | "es";
}

export interface RenderedScreen {
  container: HTMLElement;
  unmount: () => Promise<void>;
}

const mounted: RenderedScreen[] = [];

/** Unmounts everything rendered in the current test. Call from `afterEach`. */
export async function cleanup(): Promise<void> {
  while (mounted.length > 0) {
    await mounted.pop()?.unmount();
  }
  // Mantine keeps notifications in a module-level store that outlives the rendered tree.
  notifications.clean();
  document.body.innerHTML = "";
}

export async function renderScreen(
  element: ReactElement,
  { path, entry = path, language = "en" }: RenderScreenOptions,
): Promise<RenderedScreen> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(
      <MantineProvider env="test">
        <Notifications />
        <I18nextProvider i18n={createTestI18n(language)}>
          <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[entry]}>
              <Routes>
                <Route path={path} element={element} />
                <Route path="*" element={<LocationProbe />} />
              </Routes>
            </MemoryRouter>
          </QueryClientProvider>
        </I18nextProvider>
      </MantineProvider>,
    );
  });

  const rendered: RenderedScreen = {
    container,
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
  mounted.push(rendered);
  return rendered;
}

/** Renders without any provider: for things that sit above the providers, like the crash screen. */
export async function renderBare(element: ReactElement): Promise<RenderedScreen> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  const rendered: RenderedScreen = {
    container,
    unmount: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
  mounted.push(rendered);
  return rendered;
}
