import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  getLocalPage: vi.fn<(projectId: string, pageId: string) => Promise<unknown>>(),
}));

vi.mock("@lib/api/api-client", () => ({
  apiGet: mocks.apiGet,
  buildQueryString: (params: Record<string, string>) => `?${new URLSearchParams(params)}`,
}));
vi.mock("@lib/storage", () => ({ localPages: { get: mocks.getLocalPage } }));

import { exportPageQuery, loadExportPage } from "./exportQueries";

const node: PageNode = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "Button",
  props: { children: "Go" },
};

beforeEach(() => {
  mocks.apiGet.mockReset();
  mocks.getLocalPage.mockReset();
});

describe("loadExportPage", () => {
  it("reads a server page with the endpoint the editor uses", async () => {
    mocks.apiGet.mockResolvedValue({
      id: "p1",
      name: "Home",
      nodesJson: [node],
      settings: { canvas: { backgroundColor: "#fff" } },
      updatedAt: "2026-01-01",
    });

    const page = await loadExportPage({ projectId: "project-1", isLocalProject: false }, "p1");

    expect(mocks.apiGet).toHaveBeenCalledWith("/pages/get?pageId=p1", undefined);
    expect(page).toEqual({
      id: "p1",
      name: "Home",
      nodes: [node],
      settings: { canvas: { backgroundColor: "#fff" } },
    });
  });

  it("wraps the single root node that old pages stored", async () => {
    mocks.apiGet.mockResolvedValue({ id: "p1", name: "Old", nodesJson: node, updatedAt: "x" });

    const page = await loadExportPage({ projectId: "project-1", isLocalProject: false }, "p1");

    expect(page.nodes).toHaveLength(1);
    expect(page.nodes[0]?.type).toBe("Button");
    expect(page.settings).toBeNull();
  });

  it("reads a guest page from local storage without touching the API", async () => {
    mocks.getLocalPage.mockResolvedValue({
      id: "p2",
      projectId: "project-1",
      name: "Local",
      nodesJson: [node],
      settings: null,
    });

    const page = await loadExportPage({ projectId: "project-1", isLocalProject: true }, "p2");

    expect(mocks.getLocalPage).toHaveBeenCalledWith("project-1", "p2");
    expect(mocks.apiGet).not.toHaveBeenCalled();
    expect(page.name).toBe("Local");
  });

  it("fails when a guest page no longer exists", async () => {
    mocks.getLocalPage.mockResolvedValue(null);

    await expect(
      loadExportPage({ projectId: "project-1", isLocalProject: true }, "gone"),
    ).rejects.toThrow("Page not found");
  });
});

describe("exportPageQuery", () => {
  it("keeps its cache apart from the editor's page cache", () => {
    const key = exportPageQuery({ projectId: "project-1", isLocalProject: false }, "p1").queryKey;

    expect(key[0]).toBe("export");
    expect(key).toContain("p1");
  });
});
