/**
 * Pure rules behind the inspector: which section a prop belongs to, which props accept
 * breakpoint values, how a value is read and written per breakpoint, and what counts as modified.
 *
 * Responsive values follow Mantine: a plain value applies at base, and an object such as
 * `{ base: "xs", md: "lg" }` applies from each breakpoint up. Writing a breakpoint value turns the
 * plain value into an object with `base`; removing the last override turns it back into a plain
 * value, so pages that never use breakpoints stay as simple as before.
 */

import type { PropDefinition } from "@features/pages/mantine-props";

export const BREAKPOINTS = ["base", "xs", "sm", "md", "lg", "xl"] as const;
export type Breakpoint = (typeof BREAKPOINTS)[number];

export const INSPECTOR_SECTIONS = [
  "content",
  "layout",
  "spacing",
  "typography",
  "colors",
  "behavior",
  "stylesApi",
] as const;
export type InspectorSection = (typeof INSPECTOR_SECTIONS)[number];

const SPACING_PROPS = new Set([
  "m",
  "mt",
  "mb",
  "ml",
  "mr",
  "ms",
  "me",
  "mx",
  "my",
  "p",
  "pt",
  "pb",
  "pl",
  "pr",
  "ps",
  "pe",
  "px",
  "py",
  "gap",
  "spacing",
  "verticalSpacing",
]);

const TYPOGRAPHY_PROPS = new Set(["ff", "fz", "fw", "lts", "ta", "lh", "fs", "tt", "td"]);

const COLOR_PROPS = new Set(["bg", "c", "opacity", "bgsz", "bgp", "bgr", "bga"]);

/** Props Mantine accepts as responsive objects, besides the style props (see isResponsiveCapable). */
const RESPONSIVE_COMPONENT_PROPS = new Set([
  "cols",
  "span",
  "offset",
  "order",
  "gap",
  "spacing",
  "verticalSpacing",
]);

/** Value types that never take a breakpoint object. */
const NON_RESPONSIVE_TYPES = new Set([
  "children",
  "string",
  "boolean",
  "slot",
  "icon",
  "comboboxData",
  "gradient",
  "number",
  "breakpoint",
  "style",
  "classNames",
  "styles",
  "cssVariables",
]);

/** Component-specific props with this priority or higher are the component's own options. */
const COMPONENT_OPTION_PRIORITY = 30;

/**
 * The inspector section a prop is shown in. Styles API props return null: they have their own
 * section, built from the component's Styles API.
 */
export function sectionForProp(prop: PropDefinition): InspectorSection | null {
  if (prop.category === "stylesApi") return null;
  if (SPACING_PROPS.has(prop.name)) return "spacing";
  if (TYPOGRAPHY_PROPS.has(prop.name)) return "typography";
  if (COLOR_PROPS.has(prop.name)) return "colors";
  if (prop.category === "behavior" || prop.category === "responsive") return "behavior";
  if (prop.category === "content" || prop.type === "children") return "content";
  if (prop.category === "layout") return "layout";
  if ((prop.priority ?? 0) >= COMPONENT_OPTION_PRIORITY) return "content";
  return "layout";
}

/** Whether a prop takes a breakpoint object (Mantine style props and a few component props). */
export function isResponsiveCapable(prop: PropDefinition): boolean {
  if (prop.category === "responsive" || prop.category === "behavior") return false;
  if (RESPONSIVE_COMPONENT_PROPS.has(prop.name)) return true;
  if (prop.category !== "layout" && prop.category !== "style") return false;
  return !NON_RESPONSIVE_TYPES.has(prop.type);
}

export function isBreakpoint(value: unknown): value is Breakpoint {
  return typeof value === "string" && (BREAKPOINTS as readonly string[]).includes(value);
}

/** A breakpoint object: a non-array object with at least one breakpoint key. */
export function isResponsiveObject(value: unknown): value is Partial<Record<Breakpoint, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.keys(value).some(isBreakpoint);
}

/** The value a breakpoint sets explicitly (not inherited). */
export function valueAt(value: unknown, breakpoint: Breakpoint): unknown {
  if (!isResponsiveObject(value)) return breakpoint === "base" ? value : undefined;
  return value[breakpoint];
}

/**
 * The value that applies at a breakpoint when it is not set there: the nearest smaller breakpoint
 * with a value. Null when nothing applies.
 */
export function inheritedAt(
  value: unknown,
  breakpoint: Breakpoint,
): { value: unknown; from: Breakpoint } | null {
  if (!isResponsiveObject(value)) {
    return value === undefined || breakpoint === "base" ? null : { value, from: "base" };
  }
  for (let index = BREAKPOINTS.indexOf(breakpoint) - 1; index >= 0; index -= 1) {
    const from = BREAKPOINTS[index]!;
    const candidate = value[from];
    if (candidate !== undefined) return { value: candidate, from };
  }
  return null;
}

/** Drop undefined keys; a lone base key collapses back to a plain value; nothing left is undefined. */
function normalize(object: Partial<Record<Breakpoint, unknown>>): unknown {
  const entries = Object.entries(object).filter(([, value]) => value !== undefined);
  if (entries.length === 0) return undefined;
  if (entries.length === 1 && entries[0]![0] === "base") return entries[0]![1];
  return Object.fromEntries(entries);
}

/** The prop value after setting one breakpoint. Undefined removes that breakpoint's value. */
export function writeAt(current: unknown, breakpoint: Breakpoint, next: unknown): unknown {
  const object: Partial<Record<Breakpoint, unknown>> = isResponsiveObject(current)
    ? { ...current }
    : current === undefined
      ? {}
      : { base: current };
  object[breakpoint] = next;
  return normalize(object);
}

/** A prop counts as modified when it has a value on the node. */
export function isModified(value: unknown): boolean {
  return value !== undefined;
}

function searchTerms(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

/** Every search term must appear in the prop's name, label, CSS property or description. */
export function propMatchesSearch(prop: PropDefinition, query: string): boolean {
  const terms = searchTerms(query);
  if (terms.length === 0) return true;
  const haystack = [prop.name, prop.label, prop.cssProperty, prop.description]
    .filter((field): field is string => typeof field === "string")
    .join(" ")
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

/** Props of a component that apply to the node right now (showWhen conditions are checked). */
export function visibleProps(
  props: readonly PropDefinition[],
  current: Readonly<Record<string, unknown>>,
): PropDefinition[] {
  return props.filter((prop) => {
    if (!prop.showWhen) return true;
    const currentValue = current[prop.showWhen.prop];
    const { equals } = prop.showWhen;
    return Array.isArray(equals)
      ? equals.includes(currentValue as string)
      : currentValue === equals;
  });
}
