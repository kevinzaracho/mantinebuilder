import type { PageDoc, PageNode, ThemeDoc } from "@mantinebuilder/collab";
import { buildCatalog, type CatalogPropDefinition, type Catalog } from "../catalog";

/** A small catalog shaped like the client's `componentPropsMap`. Enough to exercise every prop type. */

const SPACING: CatalogPropDefinition["options"] = [
  { value: "xs" },
  { value: "sm" },
  { value: "md" },
  { value: "lg" },
  { value: "xl" },
];

export const FIXTURE_ICONS = [
  "IconHome",
  "IconShoppingCart",
  "IconStar",
  "IconStarFilled",
  "IconUser",
];
export const FIXTURE_FONTS = ["Inter", "Roboto", "Roboto Slab", "Lora"];

export const FIXTURE_COMPONENTS: Record<string, CatalogPropDefinition[]> = {
  Stack: [
    {
      name: "gap",
      type: "spacing",
      label: "Gap",
      category: "layout",
      priority: 100,
      options: SPACING,
    },
    {
      name: "align",
      type: "select",
      label: "Align",
      category: "layout",
      priority: 90,
      options: [{ value: "stretch" }, { value: "center" }, { value: "flex-start" }],
    },
  ],
  Group: [
    {
      name: "gap",
      type: "spacing",
      label: "Gap",
      category: "layout",
      priority: 100,
      options: SPACING,
    },
    {
      name: "justify",
      type: "select",
      label: "Justify",
      category: "layout",
      priority: 90,
      options: [{ value: "center" }, { value: "space-between" }],
    },
  ],
  SimpleGrid: [
    {
      name: "cols",
      type: "numberSelect",
      label: "Columns",
      category: "layout",
      numberOptions: [{ value: 1 }, { value: 2 }, { value: 3 }],
    },
    { name: "spacing", type: "spacing", label: "Spacing", category: "layout", options: SPACING },
  ],
  Paper: [
    { name: "p", type: "spacing", label: "Padding", category: "layout" },
    { name: "withBorder", type: "boolean", label: "With border", category: "style" },
    { name: "hiddenFrom", type: "breakpoint", label: "Hidden from", category: "responsive" },
  ],
  Title: [
    { name: "children", type: "children", label: "Text", category: "content", priority: 100 },
    {
      name: "order",
      type: "numberSelect",
      label: "Order",
      category: "content",
      numberOptions: [{ value: 1 }, { value: 2 }, { value: 3 }],
    },
    { name: "c", type: "color", label: "Color", category: "style" },
  ],
  Text: [
    { name: "children", type: "children", label: "Text", category: "content", priority: 100 },
    { name: "size", type: "size", label: "Size", category: "style", options: SPACING },
    { name: "lineClamp", type: "number", label: "Line clamp", category: "style" },
  ],
  Button: [
    { name: "leftSection", type: "slot", label: "Left section", category: "content", priority: 95 },
    {
      name: "rightSection",
      type: "slot",
      label: "Right section",
      category: "content",
      priority: 94,
    },
    { name: "children", type: "children", label: "Label", category: "content", priority: 100 },
    {
      name: "variant",
      type: "select",
      label: "Variant",
      category: "style",
      priority: 80,
      options: [{ value: "filled" }, { value: "light" }, { value: "outline" }],
    },
    { name: "fullWidth", type: "boolean", label: "Full width", category: "layout" },
    { name: "gradient", type: "gradient", label: "Gradient", category: "style" },
  ],
  Select: [
    { name: "data", type: "comboboxData", label: "Options", category: "content", priority: 105 },
    { name: "placeholder", type: "string", label: "Placeholder", category: "content" },
  ],
  ActionIcon: [
    { name: "children", type: "slot", label: "Icon", category: "content", priority: 100 },
  ],
  TablerIcon: [
    { name: "icon", type: "icon", label: "Icon", category: "content", priority: 100 },
    { name: "color", type: "string", label: "Color", category: "style", priority: 90 },
  ],
  Box: [{ name: "style", type: "style", label: "Style", category: "stylesApi" }],
  Image: [{ name: "src", type: "string", label: "Source", category: "content" }],
  Tabs: [{ name: "defaultValue", type: "string", label: "Default value", category: "behavior" }],
};

export const FIXTURE_CATEGORIES: Record<string, string[]> = {
  Layout: ["Stack", "Group", "SimpleGrid", "Box"],
  Typography: ["Title", "Text"],
  Inputs: ["Button"],
  Custom: ["TablerIcon"],
  Data: ["Paper", "Image"],
  Navigation: ["Tabs"],
};

export function fixtureCatalog(options: { icons?: boolean; fonts?: boolean } = {}): Catalog {
  return buildCatalog({
    components: FIXTURE_COMPONENTS,
    categories: FIXTURE_CATEGORIES,
    defaultProps: (type) => (type === "Stack" ? { gap: "md" } : {}),
    ...(options.icons === false ? {} : { icons: FIXTURE_ICONS }),
    ...(options.fonts === false ? {} : { fonts: FIXTURE_FONTS }),
  });
}

/** Deterministic UUID-shaped ids: id-1 is 00000000-0000-4000-8000-000000000001, and so on. */
export function sequentialIds(): () => string {
  let counter = 0;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${counter.toString(16).padStart(12, "0")}`;
  };
}

export const ROOT_ID = "10000000-0000-4000-8000-000000000001";
export const TITLE_ID = "10000000-0000-4000-8000-000000000002";
export const BUTTON_ID = "10000000-0000-4000-8000-000000000003";
export const ICON_ID = "10000000-0000-4000-8000-000000000004";
export const GROUP_ID = "10000000-0000-4000-8000-000000000005";

/**
 * Page: Stack (root) holds a Title and a Button. The Button has an icon in its leftSection slot.
 * A Group sits at the root after the Stack, empty.
 */
export function samplePage(): PageDoc {
  const nodes: PageNode[] = [
    {
      id: ROOT_ID,
      type: "Stack",
      props: { gap: "md" },
      children: [
        { id: TITLE_ID, type: "Title", props: { children: "Welcome to the shop", order: 1 } },
        {
          id: BUTTON_ID,
          type: "Button",
          props: {
            children: "Buy now",
            variant: "filled",
            leftSection: { id: ICON_ID, type: "TablerIcon", props: { icon: "IconShoppingCart" } },
          },
        },
      ],
    },
    { id: GROUP_ID, type: "Group", props: { gap: "sm" } },
  ];
  return { nodes };
}

export function sampleTheme(json: Record<string, unknown> = {}): ThemeDoc {
  return { json };
}
