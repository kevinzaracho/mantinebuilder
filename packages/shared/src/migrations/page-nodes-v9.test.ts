import { describe, it, expect } from "vite-plus/test";
import type { PageNode } from "../schemas/pages";
import { migratePageNodesToV9, migrateSavedNodesJson } from "./page-nodes-v9";

const node = (
  id: string,
  type: string,
  props?: Record<string, unknown>,
  children?: PageNode[],
): PageNode => ({
  id,
  type,
  ...(props ? { props } : {}),
  ...(children ? { children } : {}),
});

describe("migratePageNodesToV9", () => {
  it("renames Grid gutter to gap and keeps overflow, which Mantine 9 still accepts", () => {
    const input = [node("g1", "Grid", { gutter: "lg", overflow: "hidden", columns: 12 })];

    expect(migratePageNodesToV9(input)).toEqual([
      node("g1", "Grid", { gap: "lg", overflow: "hidden", columns: 12 }),
    ]);
  });

  it("renames Collapse in to expanded", () => {
    const input = [node("c1", "Collapse", { in: false, transitionDuration: 200 })];

    expect(migratePageNodesToV9(input)).toEqual([
      node("c1", "Collapse", { expanded: false, transitionDuration: 200 }),
    ]);
  });

  it("renames Spoiler initialState to defaultExpanded", () => {
    const input = [node("s1", "Spoiler", { initialState: true, maxHeight: 80 })];

    expect(migratePageNodesToV9(input)).toEqual([
      node("s1", "Spoiler", { defaultExpanded: true, maxHeight: 80 }),
    ]);
  });

  it("renames Text and Anchor color to c", () => {
    const input = [
      node("t1", "Text", { color: "dimmed", children: "Hi" }),
      node("a1", "Anchor", { color: "blue", href: "/x" }),
    ];

    expect(migratePageNodesToV9(input)).toEqual([
      node("t1", "Text", { c: "dimmed", children: "Hi" }),
      node("a1", "Anchor", { c: "blue", href: "/x" }),
    ]);
  });

  it("drops positionDependencies from Popover and Tooltip", () => {
    const input = [
      node("p1", "Popover", { positionDependencies: [1], withArrow: true }),
      node("t1", "Tooltip", { positionDependencies: [2], label: "tip" }),
    ];

    expect(migratePageNodesToV9(input)).toEqual([
      node("p1", "Popover", { withArrow: true }),
      node("t1", "Tooltip", { label: "tip" }),
    ]);
  });

  it("migrates nodes nested in children and in slot props", () => {
    const input = [
      node("stack", "Stack", undefined, [
        node("grid", "Grid", { gutter: "sm" }, [node("col", "Collapse", { in: true })]),
      ]),
      node("button", "Button", {
        leftSection: { type: "Text", props: { color: "red", children: "L" } },
        rightSection: node("rs", "Grid", { gutter: "xs" }),
      }),
    ];

    expect(migratePageNodesToV9(input)).toEqual([
      node("stack", "Stack", undefined, [
        node("grid", "Grid", { gap: "sm" }, [node("col", "Collapse", { expanded: true })]),
      ]),
      node("button", "Button", {
        leftSection: { type: "Text", props: { c: "red", children: "L" } },
        rightSection: node("rs", "Grid", { gap: "xs" }),
      }),
    ]);
  });

  it("does not mutate the input", () => {
    const input = [
      node("grid", "Grid", { gutter: "md", overflow: "visible" }, [
        node("col", "Collapse", { in: false }),
      ]),
      node("button", "Button", { leftSection: { type: "Text", props: { color: "red" } } }),
    ];
    const snapshot = structuredClone(input);

    migratePageNodesToV9(input);

    expect(input).toEqual(snapshot);
  });

  it("is idempotent", () => {
    const input = [
      node("grid", "Grid", { gutter: "md", overflow: "hidden" }, [
        node("col", "Collapse", { in: false, expanded: true }),
      ]),
      node("t", "Text", { color: "dimmed" }),
      node("pop", "Popover", { positionDependencies: [1] }),
    ];

    const once = migratePageNodesToV9(input);
    const twice = migratePageNodesToV9(once);

    expect(twice).toEqual(once);
  });

  it("returns the same array and node objects when nothing needs migrating", () => {
    const input = [
      node("box", "Box", { p: "md" }, [node("txt", "Text", { c: "dimmed", children: "Ok" })]),
      node("col", "Collapse", { expanded: true }),
    ];

    const result = migratePageNodesToV9(input);

    expect(result).toBe(input);
    expect(result[0]).toBe(input[0]);
    expect(result[1]).toBe(input[1]);
  });

  it("keeps the migrated sibling identity for untouched nodes", () => {
    const untouched = node("box", "Box", { p: "md" });
    const input = [untouched, node("grid", "Grid", { gutter: "md" })];

    const result = migratePageNodesToV9(input);

    expect(result[0]).toBe(untouched);
    expect(result[1]).toEqual(node("grid", "Grid", { gap: "md" }));
  });

  it("keeps the new key when both old and new names exist", () => {
    const input = [
      node("col", "Collapse", { in: false, expanded: true }),
      node("grid", "Grid", { gutter: "xs", gap: "xl" }),
      node("sp", "Spoiler", { initialState: true, defaultExpanded: false }),
      node("txt", "Text", { color: "red", c: "blue" }),
    ];

    expect(migratePageNodesToV9(input)).toEqual([
      node("col", "Collapse", { expanded: true }),
      node("grid", "Grid", { gap: "xl" }),
      node("sp", "Spoiler", { defaultExpanded: false }),
      node("txt", "Text", { c: "blue" }),
    ]);
  });

  it("leaves the same prop names alone on components that do not own them", () => {
    const input = [node("box", "Box", { in: true, color: "red", gutter: "md" })];

    expect(migratePageNodesToV9(input)).toBe(input);
  });

  it("handles nodes without props or children", () => {
    const input = [node("empty", "Stack")];

    expect(migratePageNodesToV9(input)).toBe(input);
    expect(migratePageNodesToV9([])).toEqual([]);
  });
});

describe("migrateSavedNodesJson", () => {
  it("migrates an array of nodes", () => {
    const input = [node("g", "Grid", { gutter: "md" })];

    expect(migrateSavedNodesJson(input)).toEqual([node("g", "Grid", { gap: "md" })]);
  });

  it("migrates a single saved node and keeps it a single node", () => {
    const input = node("c", "Collapse", { in: true });

    const result = migrateSavedNodesJson(input);

    expect(Array.isArray(result)).toBe(false);
    expect(result).toEqual(node("c", "Collapse", { expanded: true }));
    expect(input).toEqual(node("c", "Collapse", { in: true }));
  });

  it("passes through missing values and returns unchanged nodes as-is", () => {
    const untouched = node("box", "Box", { p: "md" });

    expect(migrateSavedNodesJson(undefined)).toBeUndefined();
    expect(migrateSavedNodesJson(null)).toBeNull();
    expect(migrateSavedNodesJson(untouched)).toBe(untouched);
  });
});
