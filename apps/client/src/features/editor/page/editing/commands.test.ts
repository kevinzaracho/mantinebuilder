import { describe, it, expect, beforeEach } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { serializeNode } from "./clipboard";
import {
  copySelectedText,
  deleteSelected,
  duplicateSelected,
  escapeSelection,
  moveSelected,
  pasteText,
  selectFirstChild,
  selectNeighbor,
  selectNodeById,
  selectParent,
  unwrapSelected,
  wrapSelected,
} from "./commands";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Stack(1) > [Text(2), Group(3) > [Title(4)]], Box(5) at the root
function seed() {
  const nodes: PageNode[] = [
    {
      id: ID(1),
      type: "Stack",
      props: { gap: "md" },
      children: [
        { id: ID(2), type: "Text", props: { children: "Hi" } },
        { id: ID(3), type: "Group", props: {}, children: [{ id: ID(4), type: "Title" }] },
      ],
    },
    { id: ID(5), type: "Box", props: {} },
  ];
  // A clean slate: a refetch of the same page would keep the unsaved edits of the previous test
  usePageEditorStore.getState().clearCurrentPage();
  usePageEditorStore.getState().setCurrentPage("page-1", "Page", nodes);
  return nodes;
}

const rootIds = () => usePageEditorStore.getState().nodesJson.map((node) => node.id);
const selected = () => usePageEditorStore.getState().selectedNodeId;

describe("editor commands", () => {
  beforeEach(() => {
    localStorage.clear();
    seed();
  });

  it("selects parents, children and neighbours", () => {
    selectNodeById(ID(4));
    expect(selectParent()).toBe(true);
    expect(selected()).toBe(ID(3));

    expect(selectFirstChild()).toBe(true);
    expect(selected()).toBe(ID(4));
    expect(selectFirstChild()).toBe(false);

    expect(selectNeighbor(-1)).toBe(true);
    expect(selected()).toBe(ID(3));
    expect(selectNeighbor(1)).toBe(true);
    expect(selected()).toBe(ID(4));
  });

  it("starts from the first node when nothing is selected", () => {
    expect(selectNeighbor(1)).toBe(true);
    expect(selected()).toBe(ID(1));
  });

  it("escape goes to the parent, then clears the selection at the top", () => {
    selectNodeById(ID(2));
    expect(escapeSelection()).toBe(ID(1));
    expect(escapeSelection()).toBeNull();
    expect(selected()).toBeNull();
  });

  it("duplicates the selection and selects the copy", () => {
    selectNodeById(ID(5));
    const copy = duplicateSelected();
    expect(copy).not.toBeNull();
    expect(selected()).toBe(copy);
    expect(rootIds()).toHaveLength(3);
  });

  it("deletes the selection", () => {
    selectNodeById(ID(5));
    expect(deleteSelected()).toBe(true);
    expect(rootIds()).toEqual([ID(1)]);
    expect(deleteSelected()).toBe(false);
  });

  it("copies the selection as clipboard text", () => {
    selectNodeById(ID(3));
    const text = copySelectedText();
    expect(text).toBe(serializeNode(usePageEditorStore.getState().getNodeById(ID(3))!));
  });

  it("pastes into a selected container as its last child", () => {
    const original = copySelectedTextOf(ID(2));
    selectNodeById(ID(3));
    const pastedId = pasteText(original);
    expect(pastedId).not.toBeNull();

    const group = usePageEditorStore.getState().getNodeById(ID(3));
    expect(group?.children?.map((node) => node.type)).toEqual(["Title", "Text"]);
    expect(selected()).toBe(pastedId);
  });

  it("pastes next to a selected leaf, in the same parent", () => {
    const original = copySelectedTextOf(ID(5));
    selectNodeById(ID(2));
    pasteText(original);
    const stack = usePageEditorStore.getState().getNodeById(ID(1));
    expect(stack?.children?.map((node) => node.type)).toEqual(["Text", "Box", "Group"]);
  });

  it("pastes at the end of the page with nothing selected, and ignores foreign text", () => {
    const original = copySelectedTextOf(ID(5));
    selectNodeById(null);
    expect(pasteText("just text")).toBeNull();
    expect(pasteText(original)).not.toBeNull();
    expect(rootIds().at(-1)).not.toBe(ID(5));
    expect(rootIds()).toHaveLength(3);
  });

  it("wraps and unwraps the selection in one step each", () => {
    selectNodeById(ID(5));
    const wrapperId = wrapSelected("Stack");
    expect(wrapperId).not.toBeNull();
    expect(usePageEditorStore.getState().getNodeById(wrapperId!)?.children?.[0]?.id).toBe(ID(5));

    expect(unwrapSelected()).toBe(true);
    expect(rootIds()).toEqual([ID(1), ID(5)]);
  });

  it("moves the selection among its siblings", () => {
    selectNodeById(ID(5));
    expect(moveSelected(-1)).toBe(true);
    expect(rootIds()).toEqual([ID(5), ID(1)]);
    expect(moveSelected(-1)).toBe(false);
  });
});

/** The clipboard text of a node in the seeded page, without changing the selection */
function copySelectedTextOf(nodeId: string): string {
  const node = usePageEditorStore.getState().getNodeById(nodeId);
  if (!node) throw new Error(`node ${nodeId} is missing`);
  return serializeNode(node);
}
