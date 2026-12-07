import { describe, it, expect } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { CLIPBOARD_KIND, parseNodeText, serializeNode, withFreshIds } from "./clipboard";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const sample: PageNode = {
  id: ID(1),
  type: "Stack",
  props: { gap: "md", leftSection: { id: ID(2), type: "TablerIcon", props: { icon: "IconHome" } } },
  meta: { label: "Hero" },
  children: [{ id: ID(3), type: "Title", props: { children: "Hello" } }],
};

describe("serializeNode and parseNodeText", () => {
  it("round-trips a node with its subtree and gives it fresh ids", () => {
    const text = serializeNode(sample);
    const parsed = parseNodeText(text, sequentialIds());
    expect(parsed).not.toBeNull();
    expect(parsed!.type).toBe("Stack");
    expect(parsed!.meta).toEqual({ label: "Hero" });
    expect(parsed!.children?.[0]?.props).toEqual({ children: "Hello" });
    // Original ids are never reused
    const ids = collectIds(parsed!);
    for (const id of collectIds(sample)) expect(ids).not.toContain(id);
  });

  it("refuses text that is not one of our nodes", () => {
    expect(parseNodeText("hello world")).toBeNull();
    expect(parseNodeText('{"type":"Title"}')).toBeNull();
    expect(parseNodeText(JSON.stringify({ kind: "other", version: 1, node: sample }))).toBeNull();
    expect(parseNodeText(JSON.stringify({ kind: CLIPBOARD_KIND, version: 9, node: sample }))).toBe(
      null,
    );
  });

  it("refuses a node that does not match the page schema", () => {
    const broken = { kind: CLIPBOARD_KIND, version: 1, node: { id: "not-a-uuid", type: "Text" } };
    expect(parseNodeText(JSON.stringify(broken))).toBeNull();
  });
});

describe("withFreshIds", () => {
  it("re-ids the node, its children and the slot props", () => {
    const copy = withFreshIds(sample, sequentialIds());
    expect(copy.id).not.toBe(sample.id);
    const slot = copy.props?.leftSection as PageNode;
    expect(slot.id).not.toBe(ID(2));
    expect(slot.props).toEqual({ icon: "IconHome" });
    expect(copy.children?.[0]?.id).not.toBe(ID(3));
  });

  it("does not touch the original", () => {
    withFreshIds(sample, sequentialIds());
    expect(sample.id).toBe(ID(1));
    expect(sample.children?.[0]?.id).toBe(ID(3));
  });
});

function sequentialIds(): () => string {
  let next = 100;
  return () => ID(next++);
}

function collectIds(node: PageNode): string[] {
  const ids = [node.id];
  for (const child of node.children ?? []) ids.push(...collectIds(child));
  const slot = node.props?.leftSection as PageNode | undefined;
  if (slot && typeof slot.id === "string") ids.push(...collectIds(slot));
  return ids;
}
