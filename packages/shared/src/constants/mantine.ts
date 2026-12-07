/**
 * Serializable version of Mantine's DEFAULT_THEME.
 * Excludes functions and non-serializable properties for safe JSON serialization.
 */
import { DEFAULT_THEME } from "@mantine/core";

const {
  activeClassName: _activeClassName,
  focusClassName: _focusClassName,
  other: _other,
  components: _components,
  variantColorResolver: _variantColorResolver,
  ...DEFAULT_THEME_SERIALIZABLE
} = DEFAULT_THEME;

export { DEFAULT_THEME_SERIALIZABLE };

/**
 * Map of component types to their slot prop names.
 * Slot props are props that accept ReactNode (components) instead of primitive values.
 *
 * This map is derived from mantine-props.ts PropDefinition entries where type === "slot".
 * When adding new slot props, update both mantine-props.ts and this map.
 *
 * @example
 * // Button has leftSection and rightSection as slots
 * componentSlotProps["Button"] // ["leftSection", "rightSection"]
 *
 * // SemiCircleProgress has label as a slot (ReactNode, not string)
 * componentSlotProps["SemiCircleProgress"] // ["label"]
 */
export const componentSlotProps: Record<string, string[]> = {
  // Buttons
  Button: ["leftSection", "rightSection"],
  ActionIcon: ["children"],
  CopyButton: ["leftSection", "rightSection"],
  CloseButton: ["icon"],

  // Inputs (with sections)
  TextInput: ["leftSection", "rightSection"],
  PasswordInput: ["leftSection", "rightSection"],
  NumberInput: ["leftSection", "rightSection"],
  Textarea: ["leftSection", "rightSection"],
  NativeSelect: ["leftSection", "rightSection"],
  Checkbox: ["leftSection", "rightSection"],
  Switch: ["leftSection", "rightSection"],
  PinInput: ["leftSection", "rightSection"],
  Slider: ["leftSection", "rightSection"],

  // Navigation
  NavLink: ["leftSection", "rightSection"],
  Anchor: ["leftSection", "rightSection"],
  Breadcrumbs: ["leftSection", "rightSection"],

  // Feedback
  Alert: ["icon"],
  Notification: ["icon"],
  Blockquote: ["icon"],

  // Data Display
  Badge: ["leftSection", "rightSection"],
  ThemeIcon: ["children"],
  RingProgress: ["label"],
  SemiCircleProgress: ["label"],
  TimelineItem: ["bullet"],

  // Accordion
  AccordionControl: ["icon", "chevron"],
};

/**
 * All possible slot prop names across all components.
 * Used when searching for nodes in slot props (we need to check all possible slots).
 */
export const ALL_SLOT_PROP_NAMES = [
  "leftSection",
  "rightSection",
  "icon",
  "children",
  "label",
  "bullet",
  "chevron",
] as const;

/**
 * Get slot prop names for a component type.
 * Returns an empty array if the component has no slot props.
 */
export function getComponentSlotProps(componentType: string): string[] {
  return componentSlotProps[componentType] ?? [];
}
