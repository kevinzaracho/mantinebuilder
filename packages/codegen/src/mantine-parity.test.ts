/**
 * Parity tests: the codegen tables must match the renderer and shared sources they mirror.
 * When the editor's renderer changes, these fail until mantine-tables.ts / mantine-meta.ts follow.
 */
import * as Mantine from "@mantine/core";
import { describe, expect, it } from "vite-plus/test";
import * as safeWrappers from "../../renderer/src/safe-wrappers";
import * as renderedRequiredProps from "../../renderer/src/required-props";
import rendererComponentsSource from "../../renderer/src/mantine-components.ts?raw";
import cornerShapeSource from "../../renderer/src/theme/use-inject-corner-shape.ts?raw";
import sharedMantineSource from "../../shared/src/constants/mantine.ts?raw";
import { CORNER_SHAPE_SELECTORS } from "./corner-shape";
import { REQUIRED_PROPS, fillRequiredProps } from "./mantine-meta";
import {
  CHILD_VALID_PARENTS,
  MANTINE_COMPONENTS,
  REF_CHILD_TYPES,
  SLOT_PROPS,
} from "./mantine-tables";

/** Parses `export const <name> = { Key: Root.Member, Key, ... }` object entries from source text. */
function parseEntries(
  source: string,
  startMarker: string,
  endMarker: string,
): Map<string, string[]> {
  const start = source.indexOf(startMarker);
  if (start < 0) throw new Error(`marker not found: ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  const block = source.slice(start, end);
  const entries = new Map<string, string[]>();
  for (const line of block.split("\n")) {
    const match = line.match(/^\s+(\w+)(?::\s*(\w+)(?:\.(\w+))?)?,\s*$/);
    if (!match) continue;
    const [, key, root, member] = match;
    if (key === undefined) continue;
    entries.set(key, member !== undefined ? [root ?? key, member] : [root ?? key]);
  }
  return entries;
}

describe("MANTINE_COMPONENTS parity with renderer mantineComponentsMap", () => {
  it("has the same keys and Mantine exports as the renderer", () => {
    const rendered = parseEntries(
      rendererComponentsSource,
      "export const mantineComponentsMap",
      "/**\n * Get component categories",
    );
    rendered.delete("TablerIcon");
    expect(Object.keys(MANTINE_COMPONENTS).sort()).toEqual([...rendered.keys()].sort());
    for (const [key, exportPath] of rendered) {
      expect(MANTINE_COMPONENTS[key], key).toEqual(exportPath);
    }
  });

  it("only points at exports that exist in @mantine/core", () => {
    const mantine = Mantine as unknown as Record<string, unknown>;
    const missing: string[] = [];
    for (const [key, [root, member]] of Object.entries(MANTINE_COMPONENTS)) {
      const base = mantine[root];
      if (base === undefined) {
        missing.push(`${key} -> ${root}`);
        continue;
      }
      if (member !== undefined && (base as Record<string, unknown>)[member] === undefined) {
        missing.push(`${key} -> ${root}.${member}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("SLOT_PROPS parity with shared componentSlotProps", () => {
  it("matches the shared constants", () => {
    const start = sharedMantineSource.indexOf("export const componentSlotProps");
    const block = sharedMantineSource.slice(start, sharedMantineSource.indexOf("};", start));
    const shared: Record<string, string[]> = {};
    for (const line of block.split("\n")) {
      const match = line.match(/^\s+(\w+): \[(.*)\],?\s*$/);
      if (match?.[1] !== undefined) {
        shared[match[1]] = [...(match[2] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? "");
      }
    }
    expect(SLOT_PROPS).toEqual(shared);
  });
});

describe("compound child tables parity with renderer safe-wrappers", () => {
  it("valid parents and ref-child types agree for every known type", () => {
    const types = new Set([
      ...Object.keys(CHILD_VALID_PARENTS),
      ...Object.keys(MANTINE_COMPONENTS),
      ...REF_CHILD_TYPES,
    ]);
    for (const type of types) {
      expect(safeWrappers.isCompoundChild(type), `isCompoundChild ${type}`).toBe(
        type in CHILD_VALID_PARENTS,
      );
      expect(safeWrappers.getValidParents(type), `parents ${type}`).toEqual(
        CHILD_VALID_PARENTS[type] ?? [],
      );
      expect(safeWrappers.requiresRefChild(type), `ref ${type}`).toBe(REF_CHILD_TYPES.has(type));
    }
  });
});

describe("REQUIRED_PROPS parity with renderer required-props", () => {
  const nodeId = "9f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
  const resolve = (rules: readonly { prop: string; value: (id: string) => unknown }[]) =>
    rules.map((rule) => ({ prop: rule.prop, value: rule.value(nodeId) }));

  it("has the same types, props and default values", () => {
    const rendered = renderedRequiredProps.requiredPropsMap;
    const renderedTypes = Object.keys(rendered).filter((type) => (rendered[type] ?? []).length > 0);
    const ourTypes = Object.keys(REQUIRED_PROPS).filter(
      (type) => (REQUIRED_PROPS[type] ?? []).length > 0,
    );
    expect(ourTypes.sort()).toEqual(renderedTypes.sort());
    for (const type of renderedTypes) {
      const renderedRules = (rendered[type] ?? []).map((rule) => ({
        prop: rule.prop,
        value:
          typeof rule.defaultValue === "function"
            ? (rule.defaultValue as (id: string) => unknown)(nodeId)
            : rule.defaultValue,
      }));
      expect(resolve(REQUIRED_PROPS[type] ?? []), type).toEqual(renderedRules);
    }
  });

  it("fills the same props as the renderer for a bare node and for a partial node", () => {
    const types = new Set([
      ...Object.keys(REQUIRED_PROPS),
      ...Object.keys(renderedRequiredProps.requiredPropsMap),
    ]);
    for (const type of types) {
      expect(fillRequiredProps(type, {}, nodeId), `${type} bare`).toEqual(
        renderedRequiredProps.fillRequiredProps(type, {}, nodeId),
      );
      const partial = { children: "custom", value: null };
      expect(fillRequiredProps(type, partial, nodeId), `${type} partial`).toEqual(
        renderedRequiredProps.fillRequiredProps(type, partial, nodeId),
      );
    }
  });
});

describe("corner shape selectors parity with the renderer", () => {
  it("lists the same selectors as use-inject-corner-shape.ts", () => {
    const start = cornerShapeSource.indexOf(".mantine-Paper-root");
    const end = cornerShapeSource.indexOf("corner-shape: ${cornerShape};", start);
    const block = cornerShapeSource.slice(start, end).replace(/\s*\{\s*$/, "");
    const rendered = block
      .split(/,\s*/)
      .map((selector) => selector.trim())
      .filter((selector) => selector.length > 0);
    expect(CORNER_SHAPE_SELECTORS).toEqual(rendered);
  });
});
