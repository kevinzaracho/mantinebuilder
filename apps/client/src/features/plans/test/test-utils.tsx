import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import i18next, { type i18n } from "i18next";
import type { ReactNode } from "react";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { vi } from "vite-plus/test";
import enPlans from "../../../../public/locales/en/plans.json";

/** Test i18n instance with the real English plan strings, so assertions read like the UI. */
export const testI18n: i18n = i18next.createInstance();
void testI18n.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  defaultNS: "plans",
  ns: ["plans"],
  resources: { en: { plans: enPlans } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

/** Renders with the providers the dialog needs: i18n, React Query and Mantine. */
export function renderWithPlanProviders(
  ui: ReactNode,
  queryClient = createTestQueryClient(),
): RenderResult {
  return render(
    <I18nextProvider i18n={testI18n}>
      <QueryClientProvider client={queryClient}>
        <MantineProvider env="test">{ui}</MantineProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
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
  method: "GET" | "POST";
  /** Matches the path without the /api prefix. */
  path: RegExp;
  handle: (request: { body: unknown }) => ApiReply | Promise<ApiReply>;
}

/**
 * Replaces fetch with a route table, so the real hooks and API client run against canned replies.
 * Every call is recorded. Unknown routes answer 404.
 */
export function installFakeApi(routes: FakeApiRoute[]): { calls: ApiCall[] } {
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
      const reply = await route.handle({ body });
      return jsonResponse(reply.status ?? 200, reply.body);
    },
  );

  vi.stubGlobal("fetch", fetchMock);
  return { calls };
}

function jsonResponse(status: number, body: unknown): Response {
  if (body === undefined) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
