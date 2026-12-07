import { describe, it, expect, beforeEach, vi } from "vite-plus/test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { PageEditorContext, type PageEditorContextValue } from "../context/PageEditorContext";
import { useCanvasViewStore, DEFAULT_FRAME_WIDTH } from "../layout/canvas-view-store";
import { renderEditor } from "../test-utils";
import { PageEditorCanvas } from "./PageEditorCanvas";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const nodes: PageNode[] = [
  {
    id: ID(1),
    type: "Stack",
    children: [{ id: ID(2), type: "Title", props: { children: "Welcome" } }],
  },
];

/** The editor context the canvas reads, with the page store's own state behind it */
function contextFor(readOnly: boolean): PageEditorContextValue {
  const store = usePageEditorStore.getState();
  return {
    readOnly,
    keyboard: {
      canvasKeyDown: vi.fn<() => void>(),
      canvasKeyUp: vi.fn<() => void>(),
      canvasClipboard: vi.fn<() => void>(),
    },
    pageId: "page-1",
    pageName: "Home",
    projectId: "project-1",
    nodesJson: store.nodesJson,
    selectedNodeId: store.selectedNodeId,
    outlinedNodeId: null,
    isDirty: false,
    isSaving: false,
    saveError: false,
    canUndo: false,
    canRedo: false,
    selectNode: store.selectNode,
    setOutlinedNode: store.setOutlinedNode,
    updateNodeProps: store.updateNodeProps,
    updateNodeMeta: store.updateNodeMeta,
    addNode: store.addNode,
    removeNode: store.removeNode,
    moveNode: store.moveNode,
    duplicateNode: store.duplicateNode,
    toggleNodeVisibility: store.toggleNodeVisibility,
    getNodeIndex: store.getNodeIndex,
    getNodeSiblings: store.getNodeSiblings,
    getNodeById: store.getNodeById,
    getParentNode: store.getParentNode,
    savePage: vi.fn<() => Promise<void>>(),
    undo: vi.fn<() => void>(),
    redo: vi.fn<() => void>(),
    setPreviewProps: store.setPreviewProps,
    clearPreviewProps: store.clearPreviewProps,
  };
}

function renderCanvas(readOnly = false) {
  return renderEditor(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PageEditorContext.Provider value={contextFor(readOnly)}>
        <PageEditorCanvas offlineNodes={null} aiTarget={null} />
      </PageEditorContext.Provider>
    </QueryClientProvider>,
  );
}

// jsdom has no layout: the viewport measures its size from these, as a browser would
function stubElementSize(width: number, height: number) {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => width,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => height,
  });
}

describe("PageEditorCanvas", () => {
  beforeEach(() => {
    stubElementSize(1000, 600);
    localStorage.clear();
    usePageEditorStore.getState().clearCurrentPage();
    usePageEditorStore.getState().setCurrentPage("page-1", "Home", nodes);
    usePageEditorStore.getState().selectNode(ID(2));
    useCanvasViewStore.setState({
      containerWidth: 1000,
      containerHeight: 600,
      frameWidth: DEFAULT_FRAME_WIDTH,
      zoom: 1,
      panX: 0,
      fitted: true,
      hoveredNodeId: null,
      rects: { [ID(2)]: { top: 40, left: 60, width: 200, height: 24 } },
      textEdit: null,
      contextMenu: null,
    });
  });

  it("draws the selection outline, its path and the selection actions over the frame", () => {
    renderCanvas();

    expect(screen.getByTestId("node-selection-outline")).toHaveTextContent("Title");
    expect(
      screen.getByRole("navigation", { name: "Path to the selected component" }),
    ).toHaveTextContent("Stack");
    expect(screen.getByRole("toolbar", { name: "Selection actions" })).toBeInTheDocument();
    expect(screen.getByRole("toolbar", { name: "Canvas controls" })).toBeInTheDocument();
    expect(screen.getByTestId("frame-size")).toHaveTextContent("1440 px");
  });

  it("does not offer the editing actions to a viewer", () => {
    renderCanvas(true);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull();
    expect(screen.getByRole("button", { name: "Select parent" })).toBeInTheDocument();
  });

  it("waits for the room before it draws a room page", () => {
    usePageEditorStore.setState({ syncMode: "room", roomLoaded: false });
    renderCanvas();
    expect(screen.queryByRole("region", { name: "Page canvas" })).toBeNull();
    usePageEditorStore.setState({ syncMode: "rest", roomLoaded: false });
  });
});
