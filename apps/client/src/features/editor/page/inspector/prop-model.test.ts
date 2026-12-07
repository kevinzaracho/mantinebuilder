import { describe, expect, it } from "vite-plus/test";
import type { PropDefinition } from "@features/pages/mantine-props";
import {
  inheritedAt,
  isModified,
  isResponsiveCapable,
  propMatchesSearch,
  sectionForProp,
  valueAt,
  visibleProps,
  writeAt,
} from "./prop-model";

const prop = (
  overrides: Partial<PropDefinition> & Pick<PropDefinition, "name">,
): PropDefinition => ({
  type: "string",
  label: overrides.name,
  category: "style",
  ...overrides,
});

describe("sectionForProp", () => {
  it("puts spacing, typography and colour props in their own sections", () => {
    expect(sectionForProp(prop({ name: "px", type: "spacing", category: "layout" }))).toBe(
      "spacing",
    );
    expect(
      sectionForProp(prop({ name: "gap", type: "spacing", category: "layout", priority: 90 })),
    ).toBe("spacing");
    expect(sectionForProp(prop({ name: "fw", type: "select" }))).toBe("typography");
    expect(sectionForProp(prop({ name: "bg", type: "color" }))).toBe("colors");
    expect(sectionForProp(prop({ name: "opacity", type: "opacity" }))).toBe("colors");
  });

  it("puts visibility and other behaviour props under Behavior", () => {
    expect(
      sectionForProp(prop({ name: "hiddenFrom", type: "breakpoint", category: "responsive" })),
    ).toBe("behavior");
    expect(sectionForProp(prop({ name: "mounted", type: "boolean", category: "behavior" }))).toBe(
      "behavior",
    );
  });

  it("puts content and children under Content, and component options too", () => {
    expect(sectionForProp(prop({ name: "children", type: "children", category: "content" }))).toBe(
      "content",
    );
    expect(sectionForProp(prop({ name: "variant", type: "select", priority: 80 }))).toBe("content");
  });

  it("puts remaining layout props under Layout, and skips Styles API props", () => {
    expect(sectionForProp(prop({ name: "w", type: "sizing", category: "layout" }))).toBe("layout");
    expect(sectionForProp(prop({ name: "display", type: "select" }))).toBe("layout");
    expect(
      sectionForProp(prop({ name: "className", type: "string", category: "stylesApi" })),
    ).toBeNull();
  });
});

describe("isResponsiveCapable", () => {
  it("accepts style props and the responsive component props", () => {
    expect(isResponsiveCapable(prop({ name: "p", type: "spacing", category: "layout" }))).toBe(
      true,
    );
    expect(isResponsiveCapable(prop({ name: "fz", type: "fontSize" }))).toBe(true);
    expect(isResponsiveCapable(prop({ name: "cols", type: "number", category: "layout" }))).toBe(
      true,
    );
  });

  it("refuses behaviour props, text and boolean props", () => {
    expect(
      isResponsiveCapable(prop({ name: "hiddenFrom", type: "breakpoint", category: "responsive" })),
    ).toBe(false);
    expect(
      isResponsiveCapable(prop({ name: "children", type: "children", category: "content" })),
    ).toBe(false);
    expect(
      isResponsiveCapable(prop({ name: "disabled", type: "boolean", category: "layout" })),
    ).toBe(false);
  });
});

describe("responsive values", () => {
  it("reads a plain value at base only", () => {
    expect(valueAt("md", "base")).toBe("md");
    expect(valueAt("md", "sm")).toBeUndefined();
  });

  it("reads explicit breakpoint values from an object", () => {
    const value = { base: "xs", md: "lg" };
    expect(valueAt(value, "base")).toBe("xs");
    expect(valueAt(value, "md")).toBe("lg");
    expect(valueAt(value, "sm")).toBeUndefined();
  });

  it("finds the value inherited from the nearest smaller breakpoint", () => {
    const value = { base: "xs", md: "lg" };
    expect(inheritedAt(value, "sm")).toEqual({ value: "xs", from: "base" });
    expect(inheritedAt(value, "xl")).toEqual({ value: "lg", from: "md" });
    expect(inheritedAt("md", "lg")).toEqual({ value: "md", from: "base" });
    expect(inheritedAt(undefined, "lg")).toBeNull();
    expect(inheritedAt(value, "base")).toBeNull();
  });

  it("turns a plain value into an object when a breakpoint is written", () => {
    expect(writeAt("md", "lg", "xl")).toEqual({ base: "md", lg: "xl" });
    expect(writeAt(undefined, "sm", 4)).toEqual({ sm: 4 });
  });

  it("writes base without losing the breakpoint overrides", () => {
    expect(writeAt({ base: "xs", md: "lg" }, "base", "sm")).toEqual({ base: "sm", md: "lg" });
    expect(writeAt({ base: "xs", md: "lg" }, "base", undefined)).toEqual({ md: "lg" });
  });

  it("collapses back to a plain value when only base is left", () => {
    expect(writeAt({ base: "xs", md: "lg" }, "md", undefined)).toBe("xs");
    expect(writeAt({ base: "xs" }, "base", undefined)).toBeUndefined();
    expect(writeAt({ md: "lg" }, "md", undefined)).toBeUndefined();
  });
});

describe("isModified", () => {
  it("counts any defined value, including breakpoint objects and zero", () => {
    expect(isModified(undefined)).toBe(false);
    expect(isModified(0)).toBe(true);
    expect(isModified({ md: "lg" })).toBe(true);
  });
});

describe("propMatchesSearch", () => {
  const margin = prop({
    name: "mt",
    label: "Margin Top",
    cssProperty: "margin-top",
    type: "spacing",
  });

  it("matches the name, label, CSS property and description", () => {
    expect(propMatchesSearch(margin, "mt")).toBe(true);
    expect(propMatchesSearch(margin, "margin top")).toBe(true);
    expect(propMatchesSearch(margin, "MARGIN-TOP")).toBe(true);
    expect(propMatchesSearch(margin, "padding")).toBe(false);
  });

  it("requires every term to match", () => {
    expect(propMatchesSearch(margin, "margin padding")).toBe(false);
    expect(propMatchesSearch(margin, "   ")).toBe(true);
  });
});

describe("visibleProps", () => {
  it("keeps props whose showWhen condition holds", () => {
    const props = [
      prop({ name: "variant" }),
      prop({ name: "color", showWhen: { prop: "variant", equals: ["filled", "light"] } }),
      prop({ name: "gradient", showWhen: { prop: "variant", equals: "gradient" } }),
    ];
    expect(visibleProps(props, { variant: "light" }).map((p) => p.name)).toEqual([
      "variant",
      "color",
    ]);
  });
});
