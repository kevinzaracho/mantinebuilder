/**
 * Required Props for Mantine Components
 *
 * Defines which props are required for a component to render without crashing.
 * Used by the page renderer to validate and auto-generate missing required props.
 *
 * IMPORTANT: Some Mantine compound components REQUIRE certain props or they throw errors.
 * For example, Tabs.Tab requires a `value` prop, otherwise it crashes.
 */

export interface RequiredPropDefinition {
  /** The prop name */
  prop: string;
  /** Default value generator - can be a static value or a function that generates unique values */
  defaultValue: unknown;
  /** Whether this prop should be auto-generated with a unique value based on nodeId */
  unique?: boolean;
}

/**
 * Map of component types to their required props
 */
export const requiredPropsMap: Record<string, RequiredPropDefinition[]> = {
  // Tabs compound components - REQUIRE value prop
  TabsTab: [
    {
      prop: "value",
      defaultValue: (nodeId: string) => `tab-${nodeId.slice(0, 8)}`,
      unique: true,
    },
    {
      prop: "children",
      defaultValue: "Tab",
    },
  ],
  TabsPanel: [
    {
      prop: "value",
      defaultValue: (nodeId: string) => `panel-${nodeId.slice(0, 8)}`,
      unique: true,
    },
  ],

  // Accordion compound components - REQUIRE value prop
  AccordionItem: [
    {
      prop: "value",
      defaultValue: (nodeId: string) => `item-${nodeId.slice(0, 8)}`,
      unique: true,
    },
  ],
  AccordionControl: [
    {
      prop: "children",
      defaultValue: "Accordion Item",
    },
  ],
  AccordionPanel: [
    {
      prop: "children",
      defaultValue: "Panel content",
    },
  ],

  // Stepper compound components
  StepperStep: [
    {
      prop: "label",
      defaultValue: "Step",
    },
  ],

  // Timeline compound components
  TimelineItem: [
    {
      prop: "title",
      defaultValue: "Timeline Item",
    },
  ],

  // List compound components
  ListItem: [
    {
      prop: "children",
      defaultValue: "List item",
    },
  ],

  // Table compound components
  TableTh: [
    {
      prop: "children",
      defaultValue: "Header",
    },
  ],
  TableTd: [
    {
      prop: "children",
      defaultValue: "Cell",
    },
  ],

  // Menu compound components
  MenuItem: [
    {
      prop: "children",
      defaultValue: "Menu Item",
    },
  ],
  MenuLabel: [
    {
      prop: "children",
      defaultValue: "Label",
    },
  ],

  // Card compound components
  CardSection: [],

  // Popover compound components
  PopoverDropdown: [
    {
      prop: "children",
      defaultValue: "Dropdown content",
    },
  ],

  // HoverCard compound components
  HoverCardDropdown: [
    {
      prop: "children",
      defaultValue: "Hover card content",
    },
  ],

  // Tooltip - requires label
  Tooltip: [
    {
      prop: "label",
      defaultValue: "Tooltip",
    },
  ],

  // Components that need children to be visible
  Button: [
    {
      prop: "children",
      defaultValue: "Button",
    },
  ],
  Text: [
    {
      prop: "children",
      defaultValue: "Text content",
    },
  ],
  Title: [
    {
      prop: "children",
      defaultValue: "Title",
    },
  ],
  Anchor: [
    {
      prop: "children",
      defaultValue: "Link",
    },
  ],
  Badge: [
    {
      prop: "children",
      defaultValue: "Badge",
    },
  ],
  Code: [
    {
      prop: "children",
      defaultValue: "code",
    },
  ],
  Kbd: [
    {
      prop: "children",
      defaultValue: "Ctrl",
    },
  ],
  Mark: [
    {
      prop: "children",
      defaultValue: "Marked",
    },
  ],
  Highlight: [
    {
      prop: "children",
      defaultValue: "Highlighted text",
    },
    {
      prop: "highlight",
      defaultValue: "Highlighted",
    },
  ],
  Blockquote: [
    {
      prop: "children",
      defaultValue: "A wise quote",
    },
  ],
  Pill: [
    {
      prop: "children",
      defaultValue: "Pill",
    },
  ],
  Alert: [
    {
      prop: "children",
      defaultValue: "Alert message",
    },
  ],
  Notification: [
    {
      prop: "children",
      defaultValue: "Notification message",
    },
  ],

  // NavLink requires label
  NavLink: [
    {
      prop: "label",
      defaultValue: "Nav Link",
    },
  ],

  // Spoiler requires labels
  Spoiler: [
    {
      prop: "showLabel",
      defaultValue: "Show more",
    },
    {
      prop: "hideLabel",
      defaultValue: "Hide",
    },
    {
      prop: "children",
      defaultValue: "Spoiler content",
    },
  ],

  // CopyButton requires value
  CopyButton: [
    {
      prop: "value",
      defaultValue: "Copy this",
    },
  ],

  // Image requires src
  Image: [
    {
      prop: "src",
      defaultValue: "https://placehold.co/400x300",
    },
  ],

  // BackgroundImage requires src
  BackgroundImage: [
    {
      prop: "src",
      defaultValue: "https://placehold.co/400x300",
    },
  ],

  // Progress requires value
  Progress: [
    {
      prop: "value",
      defaultValue: 50,
    },
  ],

  // Pagination requires total
  Pagination: [
    {
      prop: "total",
      defaultValue: 10,
    },
  ],

  // Slider default value
  Slider: [
    {
      prop: "defaultValue",
      defaultValue: 50,
    },
  ],

  // RangeSlider default value
  RangeSlider: [
    {
      prop: "defaultValue",
      defaultValue: [20, 80],
    },
  ],

  // RingProgress requires sections
  RingProgress: [
    {
      prop: "sections",
      defaultValue: [{ value: 40, color: "blue" }],
    },
  ],

  // AspectRatio requires ratio
  AspectRatio: [
    {
      prop: "ratio",
      defaultValue: 16 / 9,
    },
  ],
};

/**
 * Get required props for a component type
 */
export function getRequiredProps(type: string): RequiredPropDefinition[] {
  return requiredPropsMap[type] ?? [];
}

/**
 * Check if a component has all required props
 */
export function hasRequiredProps(type: string, props: Record<string, unknown>): boolean {
  const required = getRequiredProps(type);
  return required.every((req) => props[req.prop] !== undefined && props[req.prop] !== null);
}

/**
 * Fill in missing required props with default values
 */
export function fillRequiredProps(
  type: string,
  props: Record<string, unknown>,
  nodeId: string,
): Record<string, unknown> {
  const required = getRequiredProps(type);
  const filledProps = { ...props };

  for (const req of required) {
    if (filledProps[req.prop] === undefined || filledProps[req.prop] === null) {
      if (typeof req.defaultValue === "function") {
        filledProps[req.prop] = req.defaultValue(nodeId);
      } else {
        filledProps[req.prop] = req.defaultValue;
      }
    }
  }

  return filledProps;
}
