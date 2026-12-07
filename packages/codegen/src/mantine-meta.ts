import {
  CHILD_VALID_PARENTS,
  MANTINE_COMPONENTS,
  REF_CHILD_TYPES,
  SLOT_PROPS,
} from "./mantine-tables";

/** Editor type of the custom icon component (not a Mantine export). */
export const TABLER_ICON_TYPE = "TablerIcon";

/** Icon the renderer falls back to for missing or invalid icon names. */
export const DEFAULT_ICON_NAME = "IconStar";

/** Event props whose string value names a handler. */
export const EVENT_PROPS = ["onClick", "onChange", "onSubmit"] as const;

export interface RequiredPropRule {
  prop: string;
  /** Receives the node id. Values must be JSON-like. */
  value: (nodeId: string) => unknown;
}

const constant = (value: unknown) => () => value;

/**
 * Props the renderer fills when they are missing or null (renderer `required-props.ts`).
 * Parity with the renderer is asserted in mantine-parity.test.ts.
 */
export const REQUIRED_PROPS: Readonly<Record<string, readonly RequiredPropRule[]>> = {
  TabsTab: [
    { prop: "value", value: (nodeId) => `tab-${nodeId.slice(0, 8)}` },
    { prop: "children", value: constant("Tab") },
  ],
  TabsPanel: [{ prop: "value", value: (nodeId) => `panel-${nodeId.slice(0, 8)}` }],
  AccordionItem: [{ prop: "value", value: (nodeId) => `item-${nodeId.slice(0, 8)}` }],
  AccordionControl: [{ prop: "children", value: constant("Accordion Item") }],
  AccordionPanel: [{ prop: "children", value: constant("Panel content") }],
  StepperStep: [{ prop: "label", value: constant("Step") }],
  TimelineItem: [{ prop: "title", value: constant("Timeline Item") }],
  ListItem: [{ prop: "children", value: constant("List item") }],
  TableTh: [{ prop: "children", value: constant("Header") }],
  TableTd: [{ prop: "children", value: constant("Cell") }],
  MenuItem: [{ prop: "children", value: constant("Menu Item") }],
  MenuLabel: [{ prop: "children", value: constant("Label") }],
  PopoverDropdown: [{ prop: "children", value: constant("Dropdown content") }],
  HoverCardDropdown: [{ prop: "children", value: constant("Hover card content") }],
  Tooltip: [{ prop: "label", value: constant("Tooltip") }],
  Button: [{ prop: "children", value: constant("Button") }],
  Text: [{ prop: "children", value: constant("Text content") }],
  Title: [{ prop: "children", value: constant("Title") }],
  Anchor: [{ prop: "children", value: constant("Link") }],
  Badge: [{ prop: "children", value: constant("Badge") }],
  Code: [{ prop: "children", value: constant("code") }],
  Kbd: [{ prop: "children", value: constant("Ctrl") }],
  Mark: [{ prop: "children", value: constant("Marked") }],
  Highlight: [
    { prop: "children", value: constant("Highlighted text") },
    { prop: "highlight", value: constant("Highlighted") },
  ],
  Blockquote: [{ prop: "children", value: constant("A wise quote") }],
  Pill: [{ prop: "children", value: constant("Pill") }],
  Alert: [{ prop: "children", value: constant("Alert message") }],
  Notification: [{ prop: "children", value: constant("Notification message") }],
  NavLink: [{ prop: "label", value: constant("Nav Link") }],
  Spoiler: [
    { prop: "showLabel", value: constant("Show more") },
    { prop: "hideLabel", value: constant("Hide") },
    { prop: "children", value: constant("Spoiler content") },
  ],
  CopyButton: [{ prop: "value", value: constant("Copy this") }],
  Image: [{ prop: "src", value: constant("https://placehold.co/400x300") }],
  BackgroundImage: [{ prop: "src", value: constant("https://placehold.co/400x300") }],
  Progress: [{ prop: "value", value: constant(50) }],
  Pagination: [{ prop: "total", value: constant(10) }],
  Slider: [{ prop: "defaultValue", value: constant(50) }],
  RangeSlider: [{ prop: "defaultValue", value: constant([20, 80]) }],
  RingProgress: [{ prop: "sections", value: constant([{ value: 40, color: "blue" }]) }],
  AspectRatio: [{ prop: "ratio", value: constant(16 / 9) }],
};

/** Returns a copy of `props` with the renderer's required props filled in. */
export function fillRequiredProps(
  type: string,
  props: Record<string, unknown>,
  nodeId: string,
): Record<string, unknown> {
  const filled: Record<string, unknown> = { ...props };
  for (const rule of REQUIRED_PROPS[type] ?? []) {
    if (filled[rule.prop] === undefined || filled[rule.prop] === null) {
      filled[rule.prop] = rule.value(nodeId);
    }
  }
  return filled;
}

/** Mantine export for an editor type: `[root]` or `[root, member]` (compound children). */
export function mantineExportFor(
  type: string,
): readonly [root: string, member?: string] | undefined {
  return Object.prototype.hasOwnProperty.call(MANTINE_COMPONENTS, type)
    ? MANTINE_COMPONENTS[type]
    : undefined;
}

export function slotPropsFor(type: string): readonly string[] {
  return Object.prototype.hasOwnProperty.call(SLOT_PROPS, type) ? (SLOT_PROPS[type] ?? []) : [];
}

/** Compound children that only render inside their valid parent (renderer `isCompoundChild`). */
export function isCompoundChild(type: string): boolean {
  return Object.prototype.hasOwnProperty.call(CHILD_VALID_PARENTS, type);
}

export function validParentsFor(type: string): readonly string[] {
  return Object.prototype.hasOwnProperty.call(CHILD_VALID_PARENTS, type)
    ? (CHILD_VALID_PARENTS[type] ?? [])
    : [];
}

/** Components whose single child must accept a ref (renderer `requiresRefChild`). */
export function requiresRefChild(type: string): boolean {
  return REF_CHILD_TYPES.has(type);
}
