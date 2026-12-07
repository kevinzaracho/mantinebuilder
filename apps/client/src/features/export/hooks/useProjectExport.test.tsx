import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import type { ExportPage } from "../lib/project";
import type { ExportTarget } from "../types";

const mocks = vi.hoisted(() => ({
  pageList: vi.fn<() => unknown>(),
  themeSource: vi.fn<() => unknown>(),
  loadPage: vi.fn<(id: string) => Promise<unknown>>(),
  fetchFont: vi.fn<(id: string) => Promise<unknown>>(),
}));

vi.mock("./useExportSources", () => ({
  useExportPageList: mocks.pageList,
  useThemeSource: mocks.themeSource,
  useExportProjectName: () => "Shop",
}));
vi.mock("./exportQueries", () => ({
  exportPageQuery: (_scope: unknown, pageId: string) => ({
    queryKey: ["test", "page", pageId],
    queryFn: () => mocks.loadPage(pageId),
  }),
}));
vi.mock("@mantinebuilder/fonts", () => ({ fetchFont: mocks.fetchFont }));

import { collectProject, useProjectExport } from "./useProjectExport";

const node = (id: number, props: Record<string, unknown> = {}): PageNode => ({
  id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
  type: "Button",
  props: { children: "Go", ...props },
});

const savedPage = (id: string, name: string, nodes: PageNode[]): ExportPage => ({
  id,
  name,
  nodes,
  settings: null,
});

const target: ExportTarget = {
  projectId: "project-1",
  isLocalProject: false,
  initialTab: "project",
};
const theme = { name: "Brand", theme: { primaryColor: "violet", fontFamily: "lora" } };

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  mocks.loadPage.mockReset();
  mocks.fetchFont.mockReset().mockImplementation(async (id) => ({
    id,
    family: id === "lora" ? "Lora" : "Inter",
    category: "serif",
    weights: [400],
  }));
  usePageEditorStore.getState().clearCurrentPage();
});

describe("collectProject", () => {
  it("reads every page, the theme and the fonts they use", async () => {
    mocks.loadPage.mockImplementation(async (id) =>
      id === "p1"
        ? savedPage("p1", "Home", [node(1, { ff: "inter" })])
        : savedPage("p2", "About", [node(2)]),
    );
    const queryClient = new QueryClient();

    const snapshot = await collectProject({
      target,
      queryClient,
      pages: [
        { id: "p1", name: "Home" },
        { id: "p2", name: "About" },
      ],
      theme,
      projectName: "Shop",
    });

    expect(snapshot.pages.map((page) => page.name)).toEqual(["Home", "About"]);
    expect(snapshot.themeName).toBe("Brand");
    expect(snapshot.fonts.map((font) => font.id)).toEqual(["inter", "lora"]);
  });

  it("uses the editor's unsaved page instead of the saved copy", async () => {
    mocks.loadPage.mockImplementation(async (id) => savedPage(id, "Saved", [node(1)]));
    const live = savedPage("p1", "Edited", [node(9, { children: "Unsaved edit" })]);

    const snapshot = await collectProject({
      target,
      queryClient: new QueryClient(),
      pages: [
        { id: "p1", name: "Edited" },
        { id: "p2", name: "Other" },
      ],
      theme,
      projectName: "Shop",
      livePage: live,
    });

    expect(snapshot.pages[0]).toBe(live);
    expect(mocks.loadPage).toHaveBeenCalledTimes(1);
    expect(mocks.loadPage).toHaveBeenCalledWith("p2");
  });

  it("reads a limited number of pages at the same time", async () => {
    let inFlight = 0;
    let peak = 0;
    mocks.loadPage.mockImplementation(async (id) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 2));
      inFlight -= 1;
      return savedPage(id, id, []);
    });
    const pages = Array.from({ length: 20 }, (_, index) => ({
      id: `p${index}`,
      name: `P${index}`,
    }));

    const snapshot = await collectProject({
      target,
      queryClient: new QueryClient(),
      pages,
      theme,
      projectName: "Shop",
    });

    expect(snapshot.pages).toHaveLength(20);
    expect(peak).toBeLessThanOrEqual(6);
    expect(peak).toBeGreaterThan(1);
  });
});

describe("useProjectExport", () => {
  beforeEach(() => {
    mocks.pageList.mockReturnValue({
      pages: [{ id: "p1", name: "Home" }],
      isPending: false,
      isError: false,
    });
    mocks.themeSource.mockReturnValue({ status: "ready", value: theme });
    mocks.loadPage.mockImplementation(async (id) => savedPage(id, "Home", [node(1)]));
  });

  it("does nothing until it is enabled", () => {
    const { result } = renderHook(() => useProjectExport(target, false), { wrapper });

    expect(result.current).toEqual({ status: "idle" });
    expect(mocks.loadPage).not.toHaveBeenCalled();
  });

  it("goes from loading to ready with the generated files", async () => {
    const { result } = renderHook(() => useProjectExport(target, true), { wrapper });

    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    if (result.current.status !== "ready") throw new Error("expected ready");
    expect(result.current.snapshot.name).toBe("Shop");
    expect(Object.keys(result.current.files)).toEqual(
      expect.arrayContaining(["package.json", "src/App.tsx", "src/theme.ts", "src/pages/Home.tsx"]),
    );
  });

  it("reports an error when a page cannot be read", async () => {
    mocks.loadPage.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useProjectExport(target, true), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("error"));
  });

  it("waits for the page list and the theme", () => {
    mocks.pageList.mockReturnValue({ pages: [], isPending: true, isError: false });
    const { result } = renderHook(() => useProjectExport(target, true), { wrapper });

    expect(result.current.status).toBe("loading");
    expect(mocks.loadPage).not.toHaveBeenCalled();
  });
});
