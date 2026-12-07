/**
 * Renders a screen the way the app does (Mantine, query client, router), so tests read what a
 * person reads.
 */

import { MantineProvider } from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";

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
  /** Prime the query cache, for screens that read it (key -> data). */
  queries?: [readonly unknown[], unknown][];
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

async function mount(element: ReactElement): Promise<RenderedScreen> {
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

export function renderScreen(
  element: ReactElement,
  { path, entry = path, queries = [] }: RenderScreenOptions,
): Promise<RenderedScreen> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  for (const [key, data] of queries) {
    queryClient.setQueryData(key, data);
  }

  return mount(
    <MantineProvider env="test">
      <Notifications />
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path={path} element={element} />
            <Route path="*" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>,
  );
}

/** Renders without any provider: for things that sit above the providers, like the crash screen. */
export function renderBare(element: ReactElement): Promise<RenderedScreen> {
  return mount(element);
}
