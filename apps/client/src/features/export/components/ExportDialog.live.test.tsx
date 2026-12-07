/**
 * The dialog with its real data hooks: only the network and storage layers are replaced. Covers
 * the glue between the editor stores, the font registry and the generated code.
 */

import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { renderWithProviders, visibleCode } from "../test-utils";
import type { ExportTarget } from "../types";

const idle = { data: undefined, isPending: true, isError: false };

const mocks = vi.hoisted(() => ({
  fetchFont: vi.fn<(id: string) => Promise<unknown>>(),
}));

vi.mock("@mantinebuilder/fonts", () => ({ fetchFont: mocks.fetchFont }));
vi.mock("@features/pages/api/queryPages", () => ({
  useQueryPages: () => ({
    queryPages: { data: [{ id: "page-1", name: "Landing" }], isPending: false, isError: false },
  }),
}));
vi.mock("@features/projects/hooks/useCurrentTheme", () => ({
  useQueryCurrentTheme: () => ({
    queryCurrentTheme: {
      data: { themeId: "t1", name: "Brand", json: { fontFamily: "lora", primaryColor: "violet" } },
      isPending: false,
      isError: false,
    },
  }),
}));
vi.mock("@features/editor/theme/hooks/useQueryThemeEditor", () => ({
  useQueryThemeEditor: () => ({ queryThemeEditor: idle }),
}));
vi.mock("@lib/storage", () => ({
  useQueryLocalPages: () => idle,
  useQueryLocalProject: () => idle,
  useQueryLocalTheme: () => idle,
  useQueryLocalCurrentTheme: () => idle,
}));

import { ExportDialog } from "./ExportDialog";

const heading: PageNode = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "Title",
  props: { children: "Saved headline", ff: "lora" },
};

const target: ExportTarget = {
  projectId: "project-1",
  isLocalProject: false,
  pageId: "page-1",
  initialTab: "page",
};

beforeEach(() => {
  localStorage.clear();
  mocks.fetchFont.mockReset().mockImplementation(async (id) => ({
    id,
    family: "Lora",
    category: "serif",
    weights: [400, 700],
  }));
  usePageEditorStore.getState().clearCurrentPage();
  useThemeEditorStore.getState().clearCurrentTheme();
});

describe("ExportDialog with the real data hooks", () => {
  it("exports the unsaved edits of the open page and resolves its fonts", async () => {
    usePageEditorStore.getState().setCurrentPage("page-1", "Landing", [heading]);
    usePageEditorStore.getState().updateNodeProps(heading.id, { children: "Unsaved headline" });

    renderWithProviders(<ExportDialog target={target} />);

    await waitFor(() => expect(visibleCode()).toContain("Unsaved headline"));
    expect(visibleCode()).not.toContain("Saved headline");
    expect(visibleCode()).toContain("'Lora', serif");
    expect(mocks.fetchFont).toHaveBeenCalledWith("lora");
  });

  it("exports the active theme with its font family resolved", async () => {
    renderWithProviders(
      <ExportDialog target={{ ...target, pageId: undefined, initialTab: "theme" }} />,
    );

    expect(await screen.findByText("Theme: Brand")).toBeInTheDocument();
    await waitFor(() => expect(visibleCode()).toContain("createTheme("));
    expect(visibleCode()).toContain("'Lora', serif");
    expect(visibleCode()).toContain("violet");
  });
});
