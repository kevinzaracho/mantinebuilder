import { describe, expect, it } from "vite-plus/test";
import { normalizeNodes } from "./normalize";
import { node } from "./test-utils";

describe("normalizeNodes (Mantine 8 → 9 prop names)", () => {
  it("renames Grid gutter to gap", () => {
    const [grid] = normalizeNodes([node("Grid", { gutter: "md" })]);
    expect(grid?.props).toEqual({ gap: "md" });
  });

  it("keeps an existing gap and drops the old gutter", () => {
    const [grid] = normalizeNodes([node("Grid", { gutter: "md", gap: "xl" })]);
    expect(grid?.props).toEqual({ gap: "xl" });
  });

  it("keeps Grid overflow, which Mantine 9 still accepts", () => {
    const [hidden] = normalizeNodes([node("Grid", { overflow: "hidden" })]);
    const [visible] = normalizeNodes([node("Grid", { overflow: "visible" })]);
    expect(hidden?.props).toEqual({ overflow: "hidden" });
    expect(visible?.props).toEqual({ overflow: "visible" });
  });

  it("renames Collapse in to expanded, Spoiler initialState to defaultExpanded", () => {
    const [collapse] = normalizeNodes([node("Collapse", { in: true })]);
    const [spoiler] = normalizeNodes([node("Spoiler", { initialState: false, maxHeight: 100 })]);
    expect(collapse?.props).toEqual({ expanded: true });
    expect(spoiler?.props).toEqual({ defaultExpanded: false, maxHeight: 100 });
  });

  it("moves Text and Anchor color to c, but leaves other components alone", () => {
    const [text] = normalizeNodes([node("Text", { color: "dimmed", children: "x" })]);
    const [anchor] = normalizeNodes([node("Anchor", { color: "blue" })]);
    const [badge] = normalizeNodes([node("Badge", { color: "blue" })]);
    expect(text?.props).toEqual({ c: "dimmed", children: "x" });
    expect(anchor?.props).toEqual({ c: "blue" });
    expect(badge?.props).toEqual({ color: "blue" });
  });

  it("keeps c when both color and c are present", () => {
    const [text] = normalizeNodes([node("Text", { color: "red", c: "blue" })]);
    expect(text?.props).toEqual({ c: "blue" });
  });

  it("removes positionDependencies from Popover and Tooltip", () => {
    const [popover] = normalizeNodes([node("Popover", { positionDependencies: [1], width: 200 })]);
    const [tooltip] = normalizeNodes([node("Tooltip", { label: "hi", positionDependencies: [] })]);
    expect(popover?.props).toEqual({ width: 200 });
    expect(tooltip?.props).toEqual({ label: "hi" });
  });

  it("applies the renames inside slot props and children", () => {
    const [button] = normalizeNodes([
      node("Button", {
        children: "Go",
        leftSection: node("Text", { color: "red", children: "L" }),
      }),
    ]);
    const leftSection = button?.props?.leftSection as { props?: Record<string, unknown> };
    expect(leftSection.props).toEqual({ c: "red", children: "L" });

    const [stack] = normalizeNodes([node("Stack", undefined, [node("Grid", { gutter: "xs" })])]);
    expect(stack?.children?.[0]?.props).toEqual({ gap: "xs" });
  });

  it("does not touch non-node slot values beyond their props", () => {
    const [ring] = normalizeNodes([node("RingProgress", { label: "42%" })]);
    expect(ring?.props).toEqual({ label: "42%" });
  });

  it("never mutates its input", () => {
    const input = [node("Grid", { gutter: "md" })];
    const snapshot = JSON.stringify(input);
    normalizeNodes(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("is idempotent", () => {
    const once = normalizeNodes([
      node("Text", { color: "dimmed" }),
      node("Collapse", { in: false }),
    ]);
    expect(normalizeNodes(once)).toEqual(once);
  });

  it("keeps hidden metadata so the generator can skip the node", () => {
    const [hidden] = normalizeNodes([
      node("Text", { children: "x" }, undefined, { _hidden: true }),
    ]);
    expect(hidden?.meta).toEqual({ _hidden: true });
  });
});
