import { describe, it, expect, beforeEach } from "vite-plus/test";
import { usePageEditorStore } from "./pageEditorStore";
import type { PageNode } from "@shared/schemas";

describe("pageEditorStore", () => {
  beforeEach(() => {
    // Reset store before each test
    usePageEditorStore.setState({
      currentPageId: null,
      currentPageName: "",
      nodesJson: [],
      selectedNodeId: null,
      outlinedNodeId: null,
      canvasSettings: { backgroundColor: "var(--mantine-color-body)" },
      isDirty: false,
      isSettingsDirty: false,
      isSaving: false,
      saveError: false,
    });
    // Clear localStorage
    localStorage.clear();
  });

  describe("setCurrentPage", () => {
    it("should set the current page with nodes", () => {
      const testNodes: PageNode[] = [{ id: "1", type: "Box", props: {} }];

      usePageEditorStore.getState().setCurrentPage("page-1", "Test Page", testNodes);

      const state = usePageEditorStore.getState();
      expect(state.currentPageId).toBe("page-1");
      expect(state.currentPageName).toBe("Test Page");
      expect(state.nodesJson).toEqual(testNodes);
      expect(state.isDirty).toBe(false);
    });

    it("should reset selection when switching pages", () => {
      // Set up initial page with selection
      usePageEditorStore.getState().setCurrentPage("page-1", "Page 1", []);
      usePageEditorStore.getState().selectNode("node-1");

      // Switch to new page
      usePageEditorStore.getState().setCurrentPage("page-2", "Page 2", []);

      const state = usePageEditorStore.getState();
      expect(state.selectedNodeId).toBeNull();
      expect(state.outlinedNodeId).toBeNull();
    });
  });

  describe("node operations", () => {
    const initialNodes: PageNode[] = [
      { id: "root", type: "Box", props: { p: "md" }, children: [] },
    ];

    beforeEach(() => {
      usePageEditorStore.getState().setCurrentPage("page-1", "Test", initialNodes);
    });

    it("should add a node to root level", () => {
      const newNode: PageNode = { id: "new-1", type: "Text", props: {} };

      usePageEditorStore.getState().addNode(null, newNode);

      const state = usePageEditorStore.getState();
      expect(state.nodesJson).toHaveLength(2);
      expect(state.nodesJson[1]).toEqual(newNode);
      expect(state.isDirty).toBe(true);
    });

    it("should add a node as child of another node", () => {
      const newNode: PageNode = { id: "child-1", type: "Text", props: {} };

      usePageEditorStore.getState().addNode("root", newNode);

      const state = usePageEditorStore.getState();
      expect(state.nodesJson[0].children).toHaveLength(1);
      expect(state.nodesJson[0].children?.[0]).toEqual(newNode);
    });

    it("should update node props", () => {
      usePageEditorStore.getState().updateNodeProps("root", { color: "blue" });

      const state = usePageEditorStore.getState();
      expect(state.nodesJson[0].props).toEqual({ p: "md", color: "blue" });
      expect(state.isDirty).toBe(true);
    });

    it("should remove a node", () => {
      usePageEditorStore.getState().removeNode("root");

      const state = usePageEditorStore.getState();
      expect(state.nodesJson).toHaveLength(0);
      expect(state.selectedNodeId).toBeNull(); // Should deselect if removed
    });

    it("should duplicate a node with new ID", () => {
      const newId = usePageEditorStore.getState().duplicateNode("root");

      const state = usePageEditorStore.getState();
      expect(state.nodesJson).toHaveLength(2);
      expect(newId).not.toBe("root");
      expect(state.nodesJson[1].type).toBe("Box");
      expect(state.nodesJson[1].id).toBe(newId);
    });
  });

  describe("selection", () => {
    it("should select a node", () => {
      usePageEditorStore.getState().selectNode("node-1");

      expect(usePageEditorStore.getState().selectedNodeId).toBe("node-1");
    });

    it("should clear selection", () => {
      usePageEditorStore.getState().selectNode("node-1");
      usePageEditorStore.getState().selectNode(null);

      expect(usePageEditorStore.getState().selectedNodeId).toBeNull();
    });
  });

  describe("dirty state", () => {
    it("should mark as dirty when nodes change", () => {
      usePageEditorStore.getState().setCurrentPage("page-1", "Test", []);
      expect(usePageEditorStore.getState().isDirty).toBe(false);

      usePageEditorStore.getState().addNode(null, { id: "new", type: "Box", props: {} });
      expect(usePageEditorStore.getState().isDirty).toBe(true);
    });

    it("should clear dirty state when page is set", () => {
      usePageEditorStore.getState().setDirty(true);
      usePageEditorStore.getState().setCurrentPage("page-1", "Test", []);

      expect(usePageEditorStore.getState().isDirty).toBe(false);
    });
  });

  describe("canvas settings", () => {
    it("should update canvas background color", () => {
      usePageEditorStore.getState().updateCanvasSettings({
        backgroundColor: "#ffffff",
      });

      const state = usePageEditorStore.getState();
      expect(state.canvasSettings.backgroundColor).toBe("#ffffff");
      expect(state.isSettingsDirty).toBe(true);
    });

    it("should get page settings for saving", () => {
      usePageEditorStore.getState().updateCanvasSettings({
        backgroundColor: "#000000",
      });

      const settings = usePageEditorStore.getState().getPageSettings();
      expect(settings?.canvas?.backgroundColor).toBe("#000000");
    });
  });

  describe("tree shape actions", () => {
    const leaf = (id: string, type = "Text"): PageNode => ({ id, type, props: {} });

    function seed(nodes: PageNode[]) {
      usePageEditorStore.getState().setCurrentPage("page-1", "Page", nodes);
    }

    it("wraps a node in place and selects the wrapper", () => {
      seed([leaf("a"), leaf("b"), leaf("c")]);
      const wrapperId = usePageEditorStore
        .getState()
        .wrapNode("b", { id: "w", type: "Stack", children: [], props: {} });

      const state = usePageEditorStore.getState();
      expect(wrapperId).toBe("w");
      expect(state.nodesJson.map((node) => node.id)).toEqual(["a", "w", "c"]);
      expect(state.nodesJson[1]?.children?.map((node) => node.id)).toEqual(["b"]);
      expect(state.selectedNodeId).toBe("w");
      expect(state.isDirty).toBe(true);
    });

    it("unwraps a container into its children and keeps the order", () => {
      seed([leaf("a"), { id: "w", type: "Stack", props: {}, children: [leaf("x"), leaf("y")] }]);
      const moved = usePageEditorStore.getState().unwrapNode("w");

      expect(moved).toEqual(["x", "y"]);
      expect(usePageEditorStore.getState().nodesJson.map((node) => node.id)).toEqual([
        "a",
        "x",
        "y",
      ]);
    });

    it("does nothing to a node without children", () => {
      seed([leaf("a")]);
      expect(usePageEditorStore.getState().unwrapNode("a")).toBeNull();
      expect(usePageEditorStore.getState().nodesJson).toHaveLength(1);
    });

    it("moves a node one place among its siblings and stops at the edges", () => {
      seed([leaf("a"), leaf("b"), leaf("c")]);
      const store = usePageEditorStore.getState();

      expect(store.moveNodeBy("a", 1)).toBe(true);
      expect(usePageEditorStore.getState().nodesJson.map((node) => node.id)).toEqual([
        "b",
        "a",
        "c",
      ]);
      expect(usePageEditorStore.getState().moveNodeBy("b", -1)).toBe(false);
      expect(usePageEditorStore.getState().moveNodeBy("c", 1)).toBe(false);
    });

    it("moves nodes inside a container, not across containers", () => {
      seed([{ id: "w", type: "Stack", props: {}, children: [leaf("x"), leaf("y")] }, leaf("z")]);
      usePageEditorStore.getState().moveNodeBy("y", -1);

      const wrapper = usePageEditorStore.getState().nodesJson[0];
      expect(wrapper?.children?.map((node) => node.id)).toEqual(["y", "x"]);
      expect(usePageEditorStore.getState().nodesJson.map((node) => node.id)).toEqual(["w", "z"]);
    });
  });
});
