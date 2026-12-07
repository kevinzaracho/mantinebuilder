/**
 * Component Category Icons
 *
 * Maps component categories and types to Tabler icons
 * Uses camelCase for compound components (TabsList not Tabs.List)
 *
 * Categories follow the official Mantine documentation structure:
 * - Layout, Inputs, Combobox, Buttons, Navigation, Feedback, Overlays, Data display, Typography, Miscellaneous
 */

import {
  IconLayoutDistributeHorizontal,
  IconForms,
  IconTypography,
  IconBell,
  IconTable,
  IconMenu2,
  IconSettings,
  IconBox,
  IconStack2,
  IconLayoutColumns,
  IconLayoutGrid,
  IconSquare,
  IconMinus,
  IconSquareRoundedLetterA,
  IconCursorText,
  IconTextResize,
  IconNumber,
  IconLock,
  IconCheckbox,
  IconToggleLeft,
  IconListDetails,
  IconAdjustmentsAlt,
  IconAlertCircle,
  IconBadge,
  IconLoader,
  IconChartBar,
  IconUser,
  IconPhoto,
  IconPalette,
  IconLayoutSidebar,
  IconNote,
  IconListTree,
  IconDots,
  IconArticle,
  IconLink,
  IconCode,
  IconQuote,
  IconClick,
  IconPoint,
  IconPill,
  IconLayersIntersect,
  IconStepInto,
  IconLayoutList,
  IconCircleOff,
  IconStar,
  IconSparkles,
  IconSelect,
  IconColorSwatch,
  IconCircle,
  IconRotate,
  IconPassword,
  IconStarFilled,
  IconSlice,
  IconSearch,
  IconTags,
  IconUpload,
  IconListNumbers,
  IconChartDonut,
  IconChartPie,
  IconMessage,
  IconPin,
  IconWorld,
  IconReplace,
  IconTarget,
  IconTree,
  IconNumbers,
  IconBrackets,
  IconEyeOff,
  type Icon,
} from "@tabler/icons-react";

// Category icons - following Mantine documentation structure
export const categoryIcons: Record<string, Icon> = {
  Custom: IconSparkles,
  Layout: IconLayoutDistributeHorizontal,
  Inputs: IconForms,
  Combobox: IconSelect,
  Buttons: IconClick,
  Navigation: IconMenu2,
  Feedback: IconBell,
  Overlays: IconLayersIntersect,
  "Data display": IconTable,
  Typography: IconTypography,
  Miscellaneous: IconSettings,
};

// Component-specific icons (using camelCase for compound components)
export const componentIcons: Record<string, Icon> = {
  // Custom components (not part of Mantine)
  TablerIcon: IconStar,

  // Layout
  AspectRatio: IconSquare,
  Center: IconSquare,
  Container: IconBox,
  Flex: IconLayoutDistributeHorizontal,
  Grid: IconLayoutGrid,
  GridCol: IconLayoutGrid,
  Group: IconLayoutColumns,
  SimpleGrid: IconLayoutGrid,
  Space: IconMinus,
  Stack: IconStack2,

  // Inputs
  AngleSlider: IconRotate,
  Checkbox: IconCheckbox,
  CheckboxGroup: IconCheckbox,
  Chip: IconCircle,
  ChipGroup: IconCircle,
  ColorInput: IconPalette,
  ColorPicker: IconPalette,
  Fieldset: IconBrackets,
  FileInput: IconUpload,
  Input: IconCursorText,
  InputWrapper: IconCursorText,
  JsonInput: IconCode,
  NativeSelect: IconListDetails,
  NumberInput: IconNumber,
  PasswordInput: IconLock,
  PinInput: IconPassword,
  Radio: IconPoint,
  RadioGroup: IconPoint,
  RangeSlider: IconAdjustmentsAlt,
  Rating: IconStarFilled,
  SegmentedControl: IconSlice,
  Slider: IconAdjustmentsAlt,
  Switch: IconToggleLeft,
  SwitchGroup: IconToggleLeft,
  Textarea: IconTextResize,
  TextInput: IconCursorText,

  // Combobox
  Autocomplete: IconSearch,
  Combobox: IconSelect,
  ComboboxTarget: IconSelect,
  ComboboxDropdown: IconSelect,
  ComboboxOptions: IconSelect,
  ComboboxOption: IconSelect,
  ComboboxSearch: IconSearch,
  ComboboxEmpty: IconSelect,
  ComboboxChevron: IconSelect,
  ComboboxHeader: IconSelect,
  ComboboxFooter: IconSelect,
  ComboboxGroup: IconSelect,
  ComboboxEventsTarget: IconSelect,
  ComboboxDropdownTarget: IconSelect,
  MultiSelect: IconListDetails,
  Pill: IconPill,
  PillGroup: IconPill,
  PillsInput: IconPill,
  PillsInputField: IconPill,
  Select: IconListDetails,
  TagsInput: IconTags,

  // Buttons
  ActionIcon: IconClick,
  ActionIconGroup: IconClick,
  Button: IconSquareRoundedLetterA,
  ButtonGroup: IconSquareRoundedLetterA,
  CloseButton: IconCircleOff,
  CopyButton: IconClick,
  FileButton: IconUpload,
  UnstyledButton: IconClick,

  // Navigation
  Anchor: IconLink,
  Breadcrumbs: IconMenu2,
  Burger: IconMenu2,
  NavLink: IconLink,
  Pagination: IconDots,
  PaginationRoot: IconDots,
  PaginationFirst: IconDots,
  PaginationPrevious: IconDots,
  PaginationItems: IconDots,
  PaginationNext: IconDots,
  PaginationLast: IconDots,
  Stepper: IconStepInto,
  StepperStep: IconStepInto,
  StepperCompleted: IconStepInto,
  TableOfContents: IconListNumbers,
  Tabs: IconLayoutSidebar,
  TabsList: IconLayoutSidebar,
  TabsTab: IconLayoutSidebar,
  TabsPanel: IconLayoutSidebar,
  Tree: IconTree,

  // Feedback
  Alert: IconAlertCircle,
  Loader: IconLoader,
  Notification: IconBell,
  Progress: IconChartBar,
  ProgressRoot: IconChartBar,
  ProgressSection: IconChartBar,
  ProgressLabel: IconChartBar,
  RingProgress: IconChartDonut,
  SemiCircleProgress: IconChartPie,
  Skeleton: IconBox,

  // Overlays
  Affix: IconPin,
  Dialog: IconMessage,
  Drawer: IconLayoutSidebar,
  DrawerRoot: IconLayoutSidebar,
  DrawerOverlay: IconLayoutSidebar,
  DrawerContent: IconLayoutSidebar,
  DrawerHeader: IconLayoutSidebar,
  DrawerTitle: IconLayoutSidebar,
  DrawerCloseButton: IconLayoutSidebar,
  DrawerBody: IconLayoutSidebar,
  FloatingIndicator: IconTarget,
  HoverCard: IconLayersIntersect,
  HoverCardTarget: IconLayersIntersect,
  HoverCardDropdown: IconLayersIntersect,
  LoadingOverlay: IconLoader,
  Menu: IconMenu2,
  MenuTarget: IconMenu2,
  MenuDropdown: IconMenu2,
  MenuItem: IconMenu2,
  MenuLabel: IconMenu2,
  MenuDivider: IconMinus,
  Modal: IconLayersIntersect,
  ModalRoot: IconLayersIntersect,
  ModalOverlay: IconLayersIntersect,
  ModalContent: IconLayersIntersect,
  ModalHeader: IconLayersIntersect,
  ModalTitle: IconLayersIntersect,
  ModalCloseButton: IconLayersIntersect,
  ModalBody: IconLayersIntersect,
  Overlay: IconLayersIntersect,
  Popover: IconLayersIntersect,
  PopoverTarget: IconLayersIntersect,
  PopoverDropdown: IconLayersIntersect,
  Tooltip: IconLayersIntersect,
  TooltipFloating: IconLayersIntersect,
  TooltipGroup: IconLayersIntersect,

  // Data display
  Accordion: IconListTree,
  AccordionItem: IconListTree,
  AccordionControl: IconListTree,
  AccordionPanel: IconListTree,
  AccordionChevron: IconListTree,
  Avatar: IconUser,
  AvatarGroup: IconUser,
  BackgroundImage: IconPhoto,
  Badge: IconBadge,
  Card: IconNote,
  CardSection: IconNote,
  ColorSwatch: IconColorSwatch,
  Image: IconPhoto,
  Indicator: IconPoint,
  Kbd: IconCode,
  NumberFormatter: IconNumbers,
  Spoiler: IconArticle,
  ThemeIcon: IconPalette,
  Timeline: IconStepInto,
  TimelineItem: IconStepInto,

  // Typography
  Blockquote: IconQuote,
  Code: IconCode,
  Highlight: IconArticle,
  List: IconListTree,
  ListItem: IconListTree,
  Mark: IconArticle,
  Table: IconTable,
  TableThead: IconTable,
  TableTbody: IconTable,
  TableTfoot: IconTable,
  TableTr: IconTable,
  TableTh: IconTable,
  TableTd: IconTable,
  TableCaption: IconTable,
  TableScrollContainer: IconTable,
  Text: IconArticle,
  Title: IconTypography,

  // Miscellaneous
  Box: IconBox,
  Collapse: IconLayersIntersect,
  Divider: IconMinus,
  FocusTrap: IconTarget,
  Paper: IconNote,
  Portal: IconWorld,
  ScrollArea: IconLayoutList,
  ScrollAreaAutosize: IconLayoutList,
  Transition: IconReplace,
  VisuallyHidden: IconEyeOff,
};

/**
 * Get icon for a component type
 */
export function getComponentIcon(type: string): Icon {
  return componentIcons[type] ?? IconBox;
}

/**
 * Get icon for a component category
 */
export function getCategoryIcon(category: string): Icon {
  return categoryIcons[category] ?? IconSettings;
}

/**
 * Get category for a component type
 * Categories follow the official Mantine documentation structure
 */
export function getComponentCategory(type: string): string {
  // Custom
  if (["TablerIcon"].includes(type)) {
    return "Custom";
  }

  // Layout
  if (
    [
      "AspectRatio",
      "Center",
      "Container",
      "Flex",
      "Grid",
      "GridCol",
      "Group",
      "SimpleGrid",
      "Space",
      "Stack",
    ].includes(type)
  ) {
    return "Layout";
  }

  // Inputs
  if (
    [
      "AngleSlider",
      "Checkbox",
      "CheckboxGroup",
      "Chip",
      "ChipGroup",
      "ColorInput",
      "ColorPicker",
      "Fieldset",
      "FileInput",
      "Input",
      "InputWrapper",
      "JsonInput",
      "NativeSelect",
      "NumberInput",
      "PasswordInput",
      "PinInput",
      "Radio",
      "RadioGroup",
      "RangeSlider",
      "Rating",
      "SegmentedControl",
      "Slider",
      "Switch",
      "SwitchGroup",
      "Textarea",
      "TextInput",
    ].includes(type)
  ) {
    return "Inputs";
  }

  // Combobox
  if (
    [
      "Autocomplete",
      "Combobox",
      "ComboboxTarget",
      "ComboboxDropdown",
      "ComboboxOptions",
      "ComboboxOption",
      "ComboboxSearch",
      "ComboboxEmpty",
      "ComboboxChevron",
      "ComboboxHeader",
      "ComboboxFooter",
      "ComboboxGroup",
      "ComboboxEventsTarget",
      "ComboboxDropdownTarget",
      "MultiSelect",
      "Pill",
      "PillGroup",
      "PillsInput",
      "PillsInputField",
      "Select",
      "TagsInput",
    ].includes(type)
  ) {
    return "Combobox";
  }

  // Buttons
  if (
    [
      "ActionIcon",
      "ActionIconGroup",
      "Button",
      "ButtonGroup",
      "CloseButton",
      "CopyButton",
      "FileButton",
      "UnstyledButton",
    ].includes(type)
  ) {
    return "Buttons";
  }

  // Navigation
  if (
    [
      "Anchor",
      "Breadcrumbs",
      "Burger",
      "NavLink",
      "Pagination",
      "PaginationRoot",
      "PaginationFirst",
      "PaginationPrevious",
      "PaginationItems",
      "PaginationNext",
      "PaginationLast",
      "Stepper",
      "StepperStep",
      "StepperCompleted",
      "TableOfContents",
      "Tabs",
      "TabsList",
      "TabsTab",
      "TabsPanel",
      "Tree",
    ].includes(type)
  ) {
    return "Navigation";
  }

  // Feedback
  if (
    [
      "Alert",
      "Loader",
      "Notification",
      "Progress",
      "ProgressRoot",
      "ProgressSection",
      "ProgressLabel",
      "RingProgress",
      "SemiCircleProgress",
      "Skeleton",
    ].includes(type)
  ) {
    return "Feedback";
  }

  // Overlays
  if (
    [
      "Affix",
      "Dialog",
      "Drawer",
      "DrawerRoot",
      "DrawerOverlay",
      "DrawerContent",
      "DrawerHeader",
      "DrawerTitle",
      "DrawerCloseButton",
      "DrawerBody",
      "FloatingIndicator",
      "HoverCard",
      "HoverCardTarget",
      "HoverCardDropdown",
      "LoadingOverlay",
      "Menu",
      "MenuTarget",
      "MenuDropdown",
      "MenuItem",
      "MenuLabel",
      "MenuDivider",
      "Modal",
      "ModalRoot",
      "ModalOverlay",
      "ModalContent",
      "ModalHeader",
      "ModalTitle",
      "ModalCloseButton",
      "ModalBody",
      "Overlay",
      "Popover",
      "PopoverTarget",
      "PopoverDropdown",
      "Tooltip",
      "TooltipFloating",
      "TooltipGroup",
    ].includes(type)
  ) {
    return "Overlays";
  }

  // Data display
  if (
    [
      "Accordion",
      "AccordionItem",
      "AccordionControl",
      "AccordionPanel",
      "AccordionChevron",
      "Avatar",
      "AvatarGroup",
      "BackgroundImage",
      "Badge",
      "Card",
      "CardSection",
      "ColorSwatch",
      "Image",
      "Indicator",
      "Kbd",
      "NumberFormatter",
      "Spoiler",
      "ThemeIcon",
      "Timeline",
      "TimelineItem",
    ].includes(type)
  ) {
    return "Data display";
  }

  // Typography
  if (
    [
      "Blockquote",
      "Code",
      "Highlight",
      "List",
      "ListItem",
      "Mark",
      "Table",
      "TableThead",
      "TableTbody",
      "TableTfoot",
      "TableTr",
      "TableTh",
      "TableTd",
      "TableCaption",
      "TableScrollContainer",
      "Text",
      "Title",
    ].includes(type)
  ) {
    return "Typography";
  }

  return "Miscellaneous";
}
