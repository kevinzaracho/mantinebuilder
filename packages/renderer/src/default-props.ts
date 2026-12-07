/**
 * Default Props for Mantine Components
 *
 * Provides sensible default props when adding new components.
 *
 * IMPORTANT: Use camelCase for compound components (e.g., TabsList not Tabs.List)
 */

export function getDefaultPropsForType(type: string): Record<string, unknown> {
  switch (type) {
    // Layout
    case "Box":
      return {};
    case "Container":
      return { size: "md" };
    case "Flex":
      return { gap: "md" };
    case "Stack":
      return { gap: "md" };
    case "Group":
      return { gap: "md" };
    case "Grid":
      return { gap: "md" };
    case "GridCol":
      return { span: 6 };
    case "SimpleGrid":
      return { cols: 2, spacing: "md" };
    case "Center":
      return {};
    case "Space":
      return { h: "md" };
    case "Divider":
      return {};
    case "AspectRatio":
      return { ratio: 16 / 9 };

    // Inputs
    case "Button":
      return { children: "Button", variant: "filled" };
    case "ActionIcon":
      return {
        variant: "filled",
        children: {
          type: "TablerIcon",
          props: { icon: "IconSettings", color: "currentColor", size: "1em" },
        },
      };
    case "TextInput":
      return { placeholder: "Enter text...", label: "Label" };
    case "Textarea":
      return { placeholder: "Enter text...", label: "Label" };
    case "NumberInput":
      return { placeholder: "Enter number...", label: "Label" };
    case "PasswordInput":
      return { placeholder: "Enter password...", label: "Password" };
    case "Checkbox":
      return { label: "Checkbox" };
    case "Switch":
      return { label: "Switch" };
    case "Radio":
      return { label: "Radio" };
    case "Select":
      return { placeholder: "Select...", label: "Label", data: [] };
    case "MultiSelect":
      return { placeholder: "Select...", label: "Label", data: [] };
    case "Slider":
      return { defaultValue: 50 };
    case "RangeSlider":
      return { defaultValue: [20, 80] };
    case "FileInput":
      return { placeholder: "Pick file", label: "File" };
    case "ColorInput":
      return { placeholder: "Pick color", label: "Color" };

    // Typography
    case "Title":
      return { children: "Title", order: 2 };
    case "Text":
      return { children: "Text content" };
    case "Anchor":
      return { children: "Link", href: "#" };
    case "Highlight":
      return { children: "Highlight this text", highlight: "Highlight" };
    case "Mark":
      return { children: "Marked" };
    case "Code":
      return { children: "const x = 1;" };
    case "Kbd":
      return { children: "Ctrl + K" };
    case "Blockquote":
      return { children: "A wise quote", cite: "Author" };
    case "List":
      return {};
    case "ListItem":
      return { children: "List item" };

    // Feedback
    case "Alert":
      return {
        children: "Alert message",
        title: "Alert",
        color: "blue",
        icon: {
          type: "TablerIcon",
          props: { icon: "IconInfoCircle", color: "currentColor", size: "1em" },
        },
      };
    case "Badge":
      return { children: "Badge" };
    case "Loader":
      return { size: "md" };
    case "Progress":
      return { value: 50 };
    case "RingProgress":
      return { sections: [{ value: 40, color: "blue" }] };
    case "Skeleton":
      return { height: 50, visible: true };
    case "Notification":
      return { title: "Notification", children: "Message" };

    // Data Display
    case "Avatar":
      return { radius: "xl", size: "md" };
    case "Card":
      return { padding: "md", withBorder: true };
    case "CardSection":
      return { inheritPadding: true };
    case "Image":
      return { src: "https://placehold.co/400x300", alt: "Image" };
    case "BackgroundImage":
      return { src: "https://placehold.co/400x300" };
    case "ThemeIcon":
      return {
        size: "lg",
        variant: "light",
        children: {
          type: "TablerIcon",
          props: { icon: "IconStar", color: "currentColor", size: "1em" },
        },
      };
    case "Timeline":
      return { active: 1, bulletSize: 24 };
    case "TimelineItem":
      return { title: "Timeline Item" };
    case "Accordion":
      return { variant: "separated" };
    case "AccordionItem":
      return { value: "item-1" };
    case "AccordionControl":
      return { children: "Accordion Item" };
    case "AccordionPanel":
      return { children: "Panel content" };
    case "Spoiler":
      return { maxHeight: 100, showLabel: "Show more", hideLabel: "Hide" };
    case "Table":
      return {};
    case "TableThead":
      return {};
    case "TableTbody":
      return {};
    case "TableTfoot":
      return {};
    case "TableTr":
      return {};
    case "TableTh":
      return { children: "Header" };
    case "TableTd":
      return { children: "Cell" };
    case "TableCaption":
      return { children: "Caption" };

    // Navigation
    case "Tabs":
      return { defaultValue: "tab-1" };
    case "TabsList":
      return {};
    case "TabsTab":
      return { value: "tab-1", children: "Tab" };
    case "TabsPanel":
      return { value: "tab-1", children: "Panel content" };
    case "Breadcrumbs":
      return {};
    case "Pagination":
      return { total: 10 };
    case "Stepper":
      return { active: 1 };
    case "StepperStep":
      return { label: "Step", description: "Description" };
    case "StepperCompleted":
      return { children: "Completed!" };
    case "NavLink":
      return { label: "Nav Link" };

    // Overlays
    case "Modal":
      return { title: "Modal", opened: false };
    case "Drawer":
      return { title: "Drawer", opened: false };
    case "Popover":
      return {};
    case "PopoverTarget":
      return {};
    case "PopoverDropdown":
      return { children: "Dropdown content" };
    case "Tooltip":
      return { label: "Tooltip" };
    case "HoverCard":
      return {};
    case "HoverCardTarget":
      return {};
    case "HoverCardDropdown":
      return { children: "Hover card content" };
    case "Menu":
      return {};
    case "MenuTarget":
      return {};
    case "MenuDropdown":
      return {};
    case "MenuItem":
      return { children: "Menu Item" };
    case "MenuLabel":
      return { children: "Label" };
    case "MenuDivider":
      return {};

    // Misc
    case "Paper":
      return { p: "md", withBorder: true };
    case "ScrollArea":
      return { h: 200 };
    case "Collapse":
      return { expanded: true };
    case "CloseButton":
      return {};
    case "CopyButton":
      return { value: "Copy this" };
    case "Indicator":
      return { label: "1" };
    case "Pill":
      return { children: "Pill" };

    // Custom components (not part of Mantine)
    case "TablerIcon":
      return { icon: "IconStar", color: "currentColor", size: "1rem", strokeWidth: 2 };

    default:
      return {};
  }
}

/**
 * Default Children for components that require valid children to render
 *
 * Some components like PopoverTarget, MenuTarget require a valid element child.
 * This function returns default children nodes that will be added when creating the component.
 */
interface DefaultChildNode {
  type: string;
  props: Record<string, unknown>;
}

export function getDefaultChildrenForType(type: string): DefaultChildNode[] {
  switch (type) {
    // NO auto-create children - user must add them manually
    // The NodeTreeItem will show an alert indicator for missing required children
    default:
      return [];
  }
}

/**
 * Helper to create a PageNode with default props and children recursively
 */
export function createNodeWithDefaults(
  type: string,
  overrideProps?: Record<string, unknown>,
): {
  id: string;
  type: string;
  props: Record<string, unknown>;
  children: ReturnType<typeof createNodeWithDefaults>[];
} {
  const defaultChildren = getDefaultChildrenForType(type);
  const defaultProps = getDefaultPropsForType(type);
  return {
    id: crypto.randomUUID(),
    type,
    props: { ...defaultProps, ...overrideProps },
    children: defaultChildren.map((child) => createNodeWithDefaults(child.type, child.props)),
  };
}
