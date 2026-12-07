import { MantineProvider } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import i18next, { type i18n } from "i18next";
import type { ReactNode } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { MemoryRouter, Routes } from "react-router";
import { vi } from "vite-plus/test";
import { createChromeTheme } from "@/providers/mantine/chrome-theme";
import enProjects from "../../../../public/locales/en/projects.json";
import enSharing from "../../../../public/locales/en/sharing.json";

/** Test i18n instance with the real English strings, so assertions read like the UI. */
export const testI18n: i18n = i18next.createInstance();
void testI18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  defaultNS: "sharing",
  ns: ["sharing", "projects"],
  resources: { en: { sharing: enSharing, projects: enProjects } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

interface RenderOptions {
  /** Starting URL for the router. */
  initialPath?: string;
  /** Route table. When given, `ui` is ignored and these routes render instead. */
  routes?: ReactNode;
}

/** Renders with the providers the app mounts: i18n, React Query, Mantine, modals, notifications, router. */
export function renderWithProviders(ui: ReactNode, options: RenderOptions = {}): RenderResult {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });

  return render(
    <I18nextProvider i18n={testI18n}>
      <QueryClientProvider client={queryClient}>
        <MantineProvider env="test" theme={createChromeTheme("Close")}>
          <ModalsProvider>
            <Notifications />
            <MemoryRouter initialEntries={[options.initialPath ?? "/"]}>
              {options.routes ? <Routes>{options.routes}</Routes> : ui}
            </MemoryRouter>
          </ModalsProvider>
        </MantineProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

export interface ApiReply {
  status?: number;
  body?: unknown;
}

export interface FakeApiRoute {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Matches the path without the /api prefix. Capture groups become `params`. */
  path: RegExp;
  handle: (request: { params: string[]; body: unknown }) => ApiReply | Promise<ApiReply>;
}

/**
 * Replaces fetch with a route table, so the real hooks and the real API client run against
 * canned responses. Every call is recorded for assertions. Unknown routes answer 404.
 */
export function installFakeApi(routes: FakeApiRoute[]) {
  const calls: ApiCall[] = [];

  const fetchMock = vi.fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>(
    async (input, init) => {
      const rawUrl =
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const url = new URL(rawUrl, "http://localhost");
      const method = (init?.method ?? "GET").toUpperCase();
      const path = url.pathname.replace(/^\/api/, "");
      const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
      calls.push({ method, path, body });

      const route = routes.find(
        (candidate) => candidate.method === method && candidate.path.test(path),
      );
      if (!route) {
        return jsonResponse(404, { error: true, message: `No fake route for ${method} ${path}` });
      }

      const params = path.match(route.path)?.slice(1) ?? [];
      const reply = await route.handle({ params, body });
      return jsonResponse(reply.status ?? 200, reply.body);
    },
  );

  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}

function jsonResponse(status: number, body: unknown): Response {
  if (status === 204 || body === undefined) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
