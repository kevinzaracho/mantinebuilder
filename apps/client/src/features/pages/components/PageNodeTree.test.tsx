import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "../store/pageEditorStore";
import { PageNodeTree } from "./PageNodeTree";
import { PALETTE_MIME } from "./palette-drag";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function page(): PageNode[] {
  return [
    { id: ID(1), type: "Title", props: { children: "Hello" } },
    {
      id: ID(2),
      type: "Stack",
      props: { gap: "md" },
      children: [
        { id: ID(3), type: "Text", props: { children: "One" } },
        { id: ID(4), type: "Text", props: { children: "Two" } },
      ],
    },
    { id: ID(5), type: "Button", props: { children: "Go" } },
  ];
}

function setPage(nodes: PageNode[], selectedNodeId: string | null = null) {
  usePageEditorStore.setState({ nodesJson: nodes, selectedNodeId, outlinedNodeId: null });
}

function renderTree(options: { readOnly?: boolean } = {}) {
  return render(
    <MantineProvider>
      <PageNodeTree readOnly={options.readOnly ?? false} />
    </MantineProvider>,
  );
}

const rowFor = (nodeId: string) =>
  document.querySelector<HTMLElement>(`[role="treeitem"][data-node-id="${nodeId}"]`)!;

describe("PageNodeTree", () => {
  beforeEach(() => {
    setPage(page());
  });

  afterEach(() => {
    usePageEditorStore.setState({ nodesJson: [], selectedNodeId: null });
  });

  describe("semantics", () => {
    it("exposes a tree with levels, set positions and expanded state", () => {
      renderTree();
      const tree = screen.getByRole("tree");
      expect(tree).toHaveAttribute("aria-describedby", "page-node-tree-help");

      const items = within(tree).getAllByRole("treeitem");
      expect(items.map((item) => item.dataset.nodeId)).toEqual([ID(1), ID(2), ID(3), ID(4), ID(5)]);

      expect(rowFor(ID(1))).toHaveAttribute("aria-level", "1");
      expect(rowFor(ID(1))).toHaveAttribute("aria-posinset", "1");
      expect(rowFor(ID(1))).toHaveAttribute("aria-setsize", "3");
      expect(rowFor(ID(1))).not.toHaveAttribute("aria-expanded");
      expect(rowFor(ID(2))).toHaveAttribute("aria-expanded", "true");
      expect(rowFor(ID(3))).toHaveAttribute("aria-level", "2");
    });

    it("keeps exactly one row in the tab order", () => {
      renderTree();
      const stops = screen.getAllByRole("treeitem").filter((item) => item.tabIndex === 0);
      expect(stops).toHaveLength(1);
      expect(stops[0]).toBe(rowFor(ID(1)));
    });

    it("follows the selection for the tab stop", () => {
      setPage(page(), ID(4));
      renderTree();
      expect(rowFor(ID(4))).toHaveAttribute("aria-selected", "true");
      expect(rowFor(ID(4)).tabIndex).toBe(0);
      expect(rowFor(ID(1)).tabIndex).toBe(-1);
    });

    it("labels the expand and collapse controls", () => {
      renderTree();
      expect(screen.getByRole("button", { name: "tree.collapseAll" })).toBeEnabled();
      expect(screen.getByRole("button", { name: "tree.expandAll" })).toBeDisabled();
    });
  });

  describe("keyboard", () => {
    it("moves focus and selection with the arrow keys", () => {
      renderTree();
      rowFor(ID(1)).focus();
      fireEvent.keyDown(rowFor(ID(1)), { key: "ArrowDown" });
      expect(document.activeElement).toBe(rowFor(ID(2)));
      expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(2));

      fireEvent.keyDown(rowFor(ID(2)), { key: "End" });
      expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(5));
      fireEvent.keyDown(rowFor(ID(5)), { key: "Home" });
      expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(1));
    });

    it("collapses and expands with Left and Right, and moves to the child", () => {
      renderTree();
      rowFor(ID(2)).focus();
      fireEvent.keyDown(rowFor(ID(2)), { key: "ArrowLeft" });
      expect(rowFor(ID(2))).toHaveAttribute("aria-expanded", "false");
      expect(rowFor(ID(3))).toBeNull();

      fireEvent.keyDown(rowFor(ID(2)), { key: "ArrowRight" });
      expect(rowFor(ID(2))).toHaveAttribute("aria-expanded", "true");

      fireEvent.keyDown(rowFor(ID(2)), { key: "ArrowRight" });
      expect(document.activeElement).toBe(rowFor(ID(3)));

      fireEvent.keyDown(rowFor(ID(3)), { key: "ArrowLeft" });
      expect(document.activeElement).toBe(rowFor(ID(2)));
    });

    it("reorders with Alt+ArrowDown and keeps focus on the moved row", () => {
      renderTree();
      rowFor(ID(1)).focus();
      fireEvent.keyDown(rowFor(ID(1)), { key: "ArrowDown", altKey: true });
      const order = usePageEditorStore.getState().nodesJson.map((node) => node.id);
      expect(order).toEqual([ID(2), ID(1), ID(5)]);
      expect(document.activeElement).toBe(rowFor(ID(1)));
    });

    it("indents a row into the previous sibling with Alt+ArrowRight", () => {
      renderTree();
      rowFor(ID(5)).focus();
      fireEvent.keyDown(rowFor(ID(5)), { key: "ArrowRight", altKey: true });
      const stack = usePageEditorStore.getState().nodesJson.find((node) => node.id === ID(2));
      expect(stack?.children?.map((child) => child.id)).toEqual([ID(3), ID(4), ID(5)]);
    });

    it("renames with F2 and commits with Enter", async () => {
      renderTree();
      rowFor(ID(1)).focus();
      fireEvent.keyDown(rowFor(ID(1)), { key: "F2" });
      const input = await screen.findByRole("textbox", { name: "label" });
      await userEvent.type(input, "Headline{Enter}");
      const label = usePageEditorStore.getState().nodesJson[0]?.meta?.label;
      expect(label).toBe("Headline");
    });
  });

  describe("rename", () => {
    it("renames on double-click and cancels on Escape", async () => {
      renderTree();
      fireEvent.doubleClick(within(rowFor(ID(1))).getByText("Title"));
      const input = await screen.findByRole("textbox", { name: "label" });
      await userEvent.type(input, "Hero{Escape}");
      expect(usePageEditorStore.getState().nodesJson[0]?.meta?.label).toBeUndefined();
      expect(screen.queryByRole("textbox", { name: "label" })).toBeNull();
    });

    it("clears the label when the input is left empty", async () => {
      setPage([{ ...page()[0]!, meta: { label: "Old" } }]);
      renderTree();
      fireEvent.doubleClick(within(rowFor(ID(1))).getByText("Old"));
      const input = await screen.findByRole("textbox", { name: "label" });
      await userEvent.clear(input);
      await userEvent.keyboard("{Enter}");
      expect(usePageEditorStore.getState().nodesJson[0]?.meta?.label).toBeUndefined();
    });
  });

  describe("hide and lock", () => {
    it("hides and shows a row from its toggle", async () => {
      renderTree();
      const hide = within(rowFor(ID(5))).getByRole("button", { name: "hideComponent" });
      await userEvent.click(hide);
      expect(usePageEditorStore.getState().nodesJson[2]?.meta?._hidden).toBe(true);
      expect(rowFor(ID(5)).querySelector("[data-hidden]")).not.toBeNull();
      const show = within(rowFor(ID(5))).getByRole("button", { name: "showComponent" });
      expect(show).toHaveAttribute("aria-pressed", "true");
    });

    it("locks a row so keyboard reorder and drag are refused", async () => {
      renderTree();
      const lock = within(rowFor(ID(1))).getByRole("button", { name: "tree.lock" });
      await userEvent.click(lock);
      expect(usePageEditorStore.getState().nodesJson[0]?.meta?.locked).toBe(true);
      expect(rowFor(ID(1))).toHaveAttribute("aria-selected", "false");

      rowFor(ID(1)).focus();
      fireEvent.keyDown(rowFor(ID(1)), { key: "ArrowDown", altKey: true });
      expect(usePageEditorStore.getState().nodesJson.map((node) => node.id)[0]).toBe(ID(1));
      const dragSource = within(rowFor(ID(1)))
        .getByText("Title")
        .closest<HTMLElement>("[draggable]");
      expect(dragSource?.getAttribute("draggable")).toBe("false");
    });
  });

  describe("expand and collapse all", () => {
    it("collapses every branch and expands them again", async () => {
      renderTree();
      await userEvent.click(screen.getByRole("button", { name: "tree.collapseAll" }));
      expect(rowFor(ID(2))).toHaveAttribute("aria-expanded", "false");
      expect(rowFor(ID(3))).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: "tree.expandAll" }));
      expect(rowFor(ID(3))).not.toBeNull();
    });
  });

  describe("palette drops from the insert panel", () => {
    const dataTransfer = (payload: unknown) => ({
      types: [PALETTE_MIME],
      dropEffect: "copy",
      getData: (type: string) => (type === PALETTE_MIME ? JSON.stringify(payload) : ""),
    });

    /**
     * jsdom has no layout and no DragEvent, so the row gets a 100px rect and clientY is set on
     * the event directly. Top quarter is "before", the middle is "inside" (containers only), and
     * the bottom quarter is "after".
     */
    const dropOn = (nodeId: string, clientY: number, payload: unknown) => {
      const row = rowFor(nodeId).querySelector<HTMLElement>("[data-selected]")!;
      row.getBoundingClientRect = () =>
        ({ top: 0, bottom: 100, left: 0, right: 0, width: 0, height: 100, x: 0, y: 0 }) as DOMRect;
      for (const create of [createEvent.dragOver, createEvent.drop]) {
        const event = create(row, { dataTransfer: dataTransfer(payload) });
        Object.defineProperty(event, "clientY", { value: clientY });
        fireEvent(row, event);
      }
    };

    it("inserts after a row when dropped on its lower quarter", () => {
      renderTree();
      dropOn(ID(1), 90, { kind: "component", type: "Badge" });
      const roots = usePageEditorStore.getState().nodesJson;
      expect(roots.map((node) => node.type)).toEqual(["Title", "Badge", "Stack", "Button"]);
      expect(usePageEditorStore.getState().selectedNodeId).toBe(roots[1]!.id);
    });

    it("appends inside a container when dropped on its middle", () => {
      renderTree();
      dropOn(ID(2), 50, { kind: "component", type: "Badge" });
      const stack = usePageEditorStore.getState().nodesJson[1];
      expect(stack?.children?.map((child) => child.type)).toEqual(["Text", "Text", "Badge"]);
    });

    it("inserts a section as one labelled node", () => {
      renderTree();
      dropOn(ID(5), 90, { kind: "section", id: "footer-simple" });
      const roots = usePageEditorStore.getState().nodesJson;
      expect(roots[roots.length - 1]?.meta?.label).toBe("Footer, simple");
    });

    it("refuses drops for read-only viewers", () => {
      renderTree({ readOnly: true });
      const before = usePageEditorStore.getState().nodesJson;
      dropOn(ID(1), 90, { kind: "component", type: "Badge" });
      expect(usePageEditorStore.getState().nodesJson).toBe(before);
    });
  });

  describe("read-only", () => {
    it("shows the tree without row controls and refuses edits", () => {
      renderTree({ readOnly: true });
      expect(screen.queryByRole("button", { name: "hideComponent" })).toBeNull();
      expect(screen.queryByRole("button", { name: "tree.lock" })).toBeNull();

      const before = usePageEditorStore.getState().nodesJson;
      rowFor(ID(1)).focus();
      fireEvent.keyDown(rowFor(ID(1)), { key: "ArrowDown", altKey: true });
      fireEvent.keyDown(rowFor(ID(1)), { key: "F2" });
      act(() => {
        fireEvent.doubleClick(within(rowFor(ID(1))).getByText("Title"));
      });
      expect(usePageEditorStore.getState().nodesJson).toBe(before);
      expect(screen.queryByRole("textbox", { name: "label" })).toBeNull();
    });

    it("still lets viewers select and browse", () => {
      renderTree({ readOnly: true });
      rowFor(ID(1)).focus();
      fireEvent.keyDown(rowFor(ID(1)), { key: "ArrowDown" });
      expect(usePageEditorStore.getState().selectedNodeId).toBe(ID(2));
    });
  });
});
