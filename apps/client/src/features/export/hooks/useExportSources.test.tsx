import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import type { ExportTarget } from "../types";

interface QueryResult {
  data: unknown;
  isPending: boolean;
  isError: boolean;
}
const idle: QueryResult = { data: undefined, isPending: true, isError: false };
const done = (data: unknown): QueryResult => ({ data, isPending: false, isError: false });

const mocks = vi.hoisted(() => ({
  loadPage: vi.fn<(id: string) => Promise<unknown>>(),
  useQueryPages: vi.fn<() => unknown>(),
  useQueryCurrentTheme: vi.fn<() => unknown>(),
  useQueryThemeEditor: vi.fn<() => unknown>(),
  useQueryLocalPages: vi.fn<() => unknown>(),
  useQueryLocalProject: vi.fn<() => unknown>(),
  useQueryLocalTheme: vi.fn<() => unknown>(),
  useQueryLocalCurrentTheme: vi.fn<() => unknown>(),
}));

vi.mock("./exportQueries", () => ({
  exportPageQuery: (_scope: unknown, pageId: string) => ({
    queryKey: ["test", "page", pageId],
    queryFn: () => mocks.loadPage(pageId),
  }),
}));
vi.mock("@features/pages/api/queryPages", () => ({ useQueryPages: mocks.useQueryPages }));
vi.mock("@features/projects/hooks/useCurrentTheme", () => ({
  useQueryCurrentTheme: mocks.useQueryCurrentTheme,
}));
vi.mock("@features/editor/theme/hooks/useQueryThemeEditor", () => ({
  useQueryThemeEditor: mocks.useQueryThemeEditor,
}));
vi.mock("@lib/storage", () => ({
  useQueryLocalPages: mocks.useQueryLocalPages,
  useQueryLocalProject: mocks.useQueryLocalProject,
  useQueryLocalTheme: mocks.useQueryLocalTheme,
  useQueryLocalCurrentTheme: mocks.useQueryLocalCurrentTheme,
}));

import {
  useExportPageList,
  useExportProjectName,
  usePageSource,
  useThemeSource,
} from "./useExportSources";

const remote: ExportTarget = { projectId: "project-1", isLocalProject: false, initialTab: "page" };
const local: ExportTarget = { ...remote, isLocalProject: true };

const nodes: PageNode[] = [
  { id: "00000000-0000-4000-8000-000000000001", type: "Button", props: { children: "Go" } },
];

function makeWrapper(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  for (const mock of [
    mocks.useQueryPages,
    mocks.useQueryLocalPages,
    mocks.useQueryLocalProject,
    mocks.useQueryLocalTheme,
    mocks.useQueryLocalCurrentTheme,
  ]) {
    mock.mockReset().mockReturnValue(idle);
  }
  mocks.useQueryPages.mockReturnValue({ queryPages: idle });
  mocks.useQueryCurrentTheme.mockReset().mockReturnValue({ queryCurrentTheme: idle });
  mocks.useQueryThemeEditor.mockReset().mockReturnValue({ queryThemeEditor: idle });
  mocks.loadPage.mockReset();
  usePageEditorStore.getState().clearCurrentPage();
  useThemeEditorStore.getState().clearCurrentTheme();
});

describe("useExportPageList", () => {
  it("sorts the pages of a server project by name", () => {
    mocks.useQueryPages.mockReturnValue({
      queryPages: done([
        { id: "b", name: "Pricing" },
        { id: "a", name: "Home" },
      ]),
    });
    const { result } = renderHook(() => useExportPageList(remote), { wrapper: makeWrapper() });

    expect(result.current.pages.map((page) => page.name)).toEqual(["Home", "Pricing"]);
    expect(result.current.isPending).toBe(false);
  });

  it("reads the pages of a guest project from local storage", () => {
    mocks.useQueryLocalPages.mockReturnValue(done([{ id: "x", name: "Local page" }]));
    const { result } = renderHook(() => useExportPageList(local), { wrapper: makeWrapper() });

    expect(result.current.pages).toEqual([{ id: "x", name: "Local page" }]);
  });
});

describe("useExportProjectName", () => {
  it("reads the server project name from the cache without a request", () => {
    const client = new QueryClient();
    client.setQueryData(["project-details", "project-1"], { name: "Shop" });
    const { result } = renderHook(() => useExportProjectName(remote), {
      wrapper: makeWrapper(client),
    });

    expect(result.current).toBe("Shop");
  });

  it("reads the guest project name from local storage", () => {
    mocks.useQueryLocalProject.mockReturnValue(done({ id: "project-1", name: "Guest shop" }));
    const { result } = renderHook(() => useExportProjectName(local), {
      wrapper: makeWrapper(),
    });

    expect(result.current).toBe("Guest shop");
  });
});

describe("usePageSource", () => {
  it("exports the page open in the editor with its unsaved edits", () => {
    usePageEditorStore
      .getState()
      .setCurrentPage("page-1", "Landing", nodes, { canvas: { backgroundColor: "#eeeeee" } });
    usePageEditorStore.getState().updateNodeProps(nodes[0]?.id ?? "", { children: "Edited" });

    const { result } = renderHook(() => usePageSource({ ...remote, pageId: "page-1" }, "page-1"), {
      wrapper: makeWrapper(),
    });

    expect(result.current.status).toBe("ready");
    if (result.current.status !== "ready") return;
    expect(result.current.value.name).toBe("Landing");
    expect(result.current.value.nodes[0]?.props?.children).toBe("Edited");
    expect(result.current.value.settings?.canvas?.backgroundColor).toBe("#eeeeee");
    expect(mocks.loadPage).not.toHaveBeenCalled();
  });

  it("reads the saved page when it is not the one open in the editor", async () => {
    usePageEditorStore.getState().setCurrentPage("page-1", "Landing", nodes);
    mocks.loadPage.mockResolvedValue({
      id: "page-2",
      name: "Pricing",
      nodes,
      settings: null,
    });

    const { result } = renderHook(() => usePageSource({ ...remote, pageId: "page-1" }, "page-2"), {
      wrapper: makeWrapper(),
    });

    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(mocks.loadPage).toHaveBeenCalledWith("page-2");
  });

  it("reports an error when the page cannot be read", async () => {
    mocks.loadPage.mockRejectedValue(new Error("gone"));
    const { result } = renderHook(() => usePageSource(remote, "page-9"), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(result.current.status).toBe("error"));
  });
});

describe("useThemeSource", () => {
  it("uses the active theme of a server project", () => {
    mocks.useQueryCurrentTheme.mockReturnValue({
      queryCurrentTheme: done({ themeId: "t1", name: "Brand", json: { primaryColor: "violet" } }),
    });
    const { result } = renderHook(() => useThemeSource(remote), { wrapper: makeWrapper() });

    expect(result.current).toEqual({
      status: "ready",
      value: { name: "Brand", theme: { primaryColor: "violet" } },
    });
  });

  it("exports the default theme when the project has none", () => {
    mocks.useQueryCurrentTheme.mockReturnValue({ queryCurrentTheme: done(null) });
    const { result } = renderHook(() => useThemeSource(remote), { wrapper: makeWrapper() });

    expect(result.current).toEqual({ status: "ready", value: { name: null, theme: {} } });
  });

  it("prefers the live state of the theme open in the theme editor", () => {
    useThemeEditorStore.getState().setCurrentTheme("theme-1", { primaryColor: "red" });
    mocks.useQueryThemeEditor.mockReturnValue({
      queryThemeEditor: done({ name: "Saved name", json: { primaryColor: "blue" } }),
    });

    const { result } = renderHook(() => useThemeSource({ ...remote, themeId: "theme-1" }), {
      wrapper: makeWrapper(),
    });

    // The editor store merges the theme with the defaults, so only the live key is compared.
    expect(result.current).toMatchObject({
      status: "ready",
      value: { name: "Saved name", theme: { primaryColor: "red" } },
    });
  });

  it("uses the saved theme when the editor holds another one", () => {
    useThemeEditorStore.getState().setCurrentTheme("other-theme", { primaryColor: "red" });
    mocks.useQueryThemeEditor.mockReturnValue({
      queryThemeEditor: done({ name: "Saved name", json: { primaryColor: "blue" } }),
    });

    const { result } = renderHook(() => useThemeSource({ ...remote, themeId: "theme-1" }), {
      wrapper: makeWrapper(),
    });

    expect(result.current).toMatchObject({ value: { theme: { primaryColor: "blue" } } });
  });

  it("reads the active theme of a guest project from local storage", () => {
    mocks.useQueryLocalCurrentTheme.mockReturnValue(
      done({ id: "t1", name: "Local brand", json: { primaryColor: "grape" } }),
    );
    const { result } = renderHook(() => useThemeSource(local), { wrapper: makeWrapper() });

    expect(result.current).toEqual({
      status: "ready",
      value: { name: "Local brand", theme: { primaryColor: "grape" } },
    });
  });

  it("waits while the theme loads and reports errors", () => {
    const { result, rerender } = renderHook(() => useThemeSource(remote), {
      wrapper: makeWrapper(),
    });
    expect(result.current.status).toBe("loading");

    mocks.useQueryCurrentTheme.mockReturnValue({
      queryCurrentTheme: { data: undefined, isPending: false, isError: true },
    });
    rerender();
    expect(result.current.status).toBe("error");
  });
});
