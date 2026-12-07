/**
 * Component Nesting Rules
 *
 * Defines which Mantine components can be nested inside others.
 * Used for drag and drop validation.
 *
 * IMPORTANT: All compound components use camelCase (TabsList not Tabs.List)
 */

/**
 * Components that REQUIRE a specific parent component.
 * If a component is here, it CANNOT be at root level or inside any other parent.
 */
export const requiredParent: Record<string, string[]> = {
  // Popover compound components
  PopoverTarget: ["Popover"],
  PopoverDropdown: ["Popover"],

  // HoverCard compound components
  HoverCardTarget: ["HoverCard"],
  HoverCardDropdown: ["HoverCard"],

  // Menu compound components
  MenuTarget: ["Menu"],
  MenuDropdown: ["Menu"],
  MenuItem: ["MenuDropdown"],
  MenuLabel: ["MenuDropdown"],
  MenuDivider: ["MenuDropdown"],

  // Tabs compound components
  TabsList: ["Tabs"],
  TabsTab: ["TabsList"],
  TabsPanel: ["Tabs"],

  // Card compound components
  CardSection: ["Card"],

  // Grid compound components
  GridCol: ["Grid"],

  // List compound components
  ListItem: ["List"],

  // Accordion compound components
  AccordionItem: ["Accordion"],
  AccordionControl: ["AccordionItem"],
  AccordionPanel: ["AccordionItem"],

  // Table compound components
  TableThead: ["Table"],
  TableTbody: ["Table"],
  TableTr: ["TableThead", "TableTbody"],
  TableTh: ["TableTr"],
  TableTd: ["TableTr"],

  // Stepper compound components
  StepperStep: ["Stepper"],

  // Timeline compound components
  TimelineItem: ["Timeline"],
};

/**
 * Components that can ONLY contain specific children.
 * Any other child type is not allowed.
 */
export const allowedChildren: Record<string, string[]> = {
  // Overlays
  Popover: ["PopoverTarget", "PopoverDropdown"],
  HoverCard: ["HoverCardTarget", "HoverCardDropdown"],
  Menu: ["MenuTarget", "MenuDropdown"],
  MenuDropdown: ["MenuItem", "MenuLabel", "MenuDivider"],

  // Navigation
  Tabs: ["TabsList", "TabsPanel"],
  TabsList: ["TabsTab"],

  // Layout
  Grid: ["GridCol"],

  // Typography
  List: ["ListItem"],

  // Data Display
  Table: ["TableThead", "TableTbody"],
  TableThead: ["TableTr"],
  TableTbody: ["TableTr"],
  TableTr: ["TableTh", "TableTd"],
  Accordion: ["AccordionItem"],
  AccordionItem: ["AccordionControl", "AccordionPanel"],
  Stepper: ["StepperStep"],
  Timeline: ["TimelineItem"],

  // NOTE: RadioGroup, CheckboxGroup, SwitchGroup, ChipGroup are NOT here
  // because they find their children recursively at any nesting level.
  // Users can wrap Radio/Checkbox/Switch/Chip in Group, Stack, Flex, etc.
};

/**
 * Components that CANNOT have any children.
 * These are leaf nodes in the component tree.
 */
export const noChildren: string[] = [
  // Input components (no nested children)
  "TextInput",
  "Textarea",
  "NumberInput",
  "PasswordInput",
  "Checkbox",
  "Switch",
  "Radio",
  "Select",
  "MultiSelect",
  "Slider",
  "RangeSlider",
  "FileInput",
  "ColorInput",

  // Layout components without children
  "Space",
  "Divider",

  // Feedback components
  "Loader",
  "Skeleton",

  // Data display
  "Image",
  "Avatar",

  // Specific compound parts that truly have no children
  "MenuDivider",
  // NOTE: PopoverTarget, HoverCardTarget, MenuTarget NEED exactly one child
  // that accepts refs. They are NOT in this list because they DO have children.
];

/**
 * Get human-readable error message for nesting violations
 */
export function getNestingErrorMessage(
  sourceType: string,
  targetParentType: string | null,
): string {
  // Check if source requires specific parent
  if (requiredParent[sourceType]) {
    const allowed = requiredParent[sourceType];
    if (targetParentType === null) {
      return `${sourceType} must be inside ${allowed.join(" or ")}`;
    }
    if (!allowed.includes(targetParentType)) {
      return `${sourceType} can only be inside ${allowed.join(" or ")}, not ${targetParentType}`;
    }
  }

  // Check if target only allows specific children
  if (targetParentType && allowedChildren[targetParentType]) {
    const allowed = allowedChildren[targetParentType];
    if (!allowed.includes(sourceType)) {
      return `${targetParentType} can only contain ${allowed.join(", ")}`;
    }
  }

  // Check if target doesn't allow children
  if (targetParentType && noChildren.includes(targetParentType)) {
    return `${targetParentType} cannot have children`;
  }

  return "Invalid move";
}
