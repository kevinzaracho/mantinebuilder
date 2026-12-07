import { describe, it, expect, beforeEach, vi } from "vite-plus/test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useAiConversationStore } from "@features/ai/store/ai-conversation-store";
import { openExportDialog } from "@features/export";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { renderEditor } from "../test-utils";
import { PageEditorTopBar } from "./PageEditorTopBar";
import { useEditorLayoutStore } from "./editor-layout-store";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn<(to: string) => void>() }));

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useNavigate: () => navigate,
}));
vi.mock("@features/collab/components/CollabHeader", () => ({ CollabHeader: () => null }));
vi.mock("@features/sharing/components/ShareButton", () => ({ ShareButton: () => null }));
vi.mock("../components/PreviewPopoverButton", () => ({ PreviewPopoverButton: () => null }));
vi.mock("@components/layout/sidebar", () => ({ PageEditorMenu: () => null }));
vi.mock("@features/export", () => ({
  openExportDialog: vi.fn<(target: unknown) => void>(),
  toExportTarget: (props: unknown) => props,
}));
vi.mock("@features/pages/api/queryPages", () => ({
  useQueryPages: () => ({
    queryPages: {
      data: [
        { id: "page-1", name: "Home" },
        { id: "page-2", name: "About us" },
      ],
    },
  }),
}));
vi.mock("@lib/storage", () => ({ useQueryLocalPages: () => ({ data: [] }) }));

function renderTopBar(overrides: Partial<Parameters<typeof PageEditorTopBar>[0]> = {}) {
  return renderEditor(
    <PageEditorTopBar
      projectId="project-1"
      projectName="Brand site"
      projectLoading={false}
      pageId="page-1"
      pageName="Home"
      pageLoading={false}
      isLocalProject={false}
      {...overrides}
    />,
  );
}

describe("PageEditorTopBar", () => {
  beforeEach(() => {
    localStorage.clear();
    navigate.mockReset();
    vi.mocked(openExportDialog).mockReset();
    usePageEditorStore.setState({
      isDirty: false,
      isSaving: false,
      saveError: false,
      selectedNodeId: null,
    });
    useEditorLayoutStore.setState({ leftOpen: true, rightOpen: true, leftTab: "layers" });
    useAiConversationStore.setState({ panelTab: "inspector", focusRequest: 0 });
  });

  it("is the page header, with the project, the page and the save state", () => {
    renderTopBar();
    expect(screen.getByRole("banner", { name: "Page editor" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Brand site" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch page (now Home)" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("All changes saved");
  });

  it("shows unsaved changes and a failed save", () => {
    usePageEditorStore.setState({ isDirty: true });
    const { unmount } = renderTopBar();
    expect(screen.getByRole("status")).toHaveTextContent("Unsaved changes");
    unmount();

    usePageEditorStore.setState({ isDirty: false, saveError: true });
    renderTopBar();
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't save");
  });

  it("goes back to the project", async () => {
    const user = userEvent.setup();
    renderTopBar();
    await user.click(screen.getByRole("button", { name: "Back to project" }));
    expect(navigate).toHaveBeenCalledWith("/project/project-1");
  });

  it("switches to another page of the project", async () => {
    const user = userEvent.setup();
    renderTopBar();
    await user.click(screen.getByRole("button", { name: "Switch page (now Home)" }));
    await user.click(screen.getByRole("menuitem", { name: "About us" }));
    expect(navigate).toHaveBeenCalledWith("/project/project-1/page/page-2");
  });

  it("opens the export dialog for this page", async () => {
    const user = userEvent.setup();
    renderTopBar();
    await user.click(screen.getByRole("button", { name: "Export code" }));
    expect(openExportDialog).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "project-1", pageId: "page-1", kind: "page" }),
    );
  });

  it("opens the AI tab from the AI button", async () => {
    const user = userEvent.setup();
    renderTopBar();
    const ai = screen.getByRole("button", { name: "Ask AI" });
    expect(ai).toHaveAttribute("aria-pressed", "false");
    await user.click(ai);
    expect(useAiConversationStore.getState().panelTab).toBe("ai");
    expect(useEditorLayoutStore.getState().rightOpen).toBe(true);
  });

  it("shows and hides the side panels from the toggles", async () => {
    const user = userEvent.setup();
    renderTopBar();
    const left = screen.getByRole("button", { name: "Show or hide layers, pages and insert" });
    expect(left).toHaveAttribute("aria-pressed", "true");
    await user.click(left);
    expect(useEditorLayoutStore.getState().leftOpen).toBe(false);
  });

  it("names the project's own page list for a local project", () => {
    renderTopBar({ isLocalProject: true });
    expect(screen.getByRole("button", { name: "Switch page (now Home)" })).toBeInTheDocument();
  });
});

describe("PageEditorTopBar accessibility", () => {
  it("has no axe violations and no unnamed buttons", async () => {
    renderTopBar();

    expect(screen.getByRole("button", { name: "Switch page (now Home)" })).toBeInTheDocument();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
