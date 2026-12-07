/**
 * Tabler Icons Registry
 *
 * Provides access to all Tabler icons for the visual editor.
 * Icons are loaded dynamically to avoid bundling all 5000+ icons.
 */

import * as TablerIcons from "@tabler/icons-react";
import type { IconProps, Icon } from "@tabler/icons-react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

// Type for Tabler icon component (matches @tabler/icons-react export type)
export type TablerIconComponent = ForwardRefExoticComponent<IconProps & RefAttributes<Icon>>;

// Type for the icons module
type TablerIconsModule = Record<string, TablerIconComponent | undefined>;

// Cast is required because TablerIcons includes non-icon exports (createReactComponent, etc.)
// We filter these out below using the Icon prefix check
const allIcons = TablerIcons as unknown as TablerIconsModule;

// Filter to get only Icon* exports (they are objects with $$typeof for React components)
export const tablerIconNames: string[] = Object.keys(allIcons)
  .filter(
    (key) => key.startsWith("Icon") && allIcons[key] != null && typeof allIcons[key] === "object",
  )
  .sort();

/**
 * Get an icon component by name
 * @param iconName - The icon name (e.g., "IconUser", "IconHome")
 * @returns The icon component or undefined if not found
 */
export function getTablerIcon(iconName: string): TablerIconComponent | undefined {
  if (!iconName || !iconName.startsWith("Icon")) {
    return undefined;
  }
  return allIcons[iconName];
}

/**
 * Check if an icon name is valid
 */
export function isValidTablerIcon(iconName: string): boolean {
  return (
    iconName in allIcons && allIcons[iconName] != null && typeof allIcons[iconName] === "object"
  );
}

/**
 * Get popular/common icons for quick access
 */
export const popularIcons = [
  "IconHome",
  "IconUser",
  "IconSettings",
  "IconSearch",
  "IconPlus",
  "IconMinus",
  "IconX",
  "IconCheck",
  "IconChevronRight",
  "IconChevronLeft",
  "IconChevronDown",
  "IconChevronUp",
  "IconArrowRight",
  "IconArrowLeft",
  "IconArrowUp",
  "IconArrowDown",
  "IconMenu2",
  "IconDotsVertical",
  "IconDots",
  "IconEdit",
  "IconPencil",
  "IconTrash",
  "IconDownload",
  "IconUpload",
  "IconShare",
  "IconHeart",
  "IconStar",
  "IconBell",
  "IconMail",
  "IconPhone",
  "IconCalendar",
  "IconClock",
  "IconMapPin",
  "IconLink",
  "IconExternalLink",
  "IconCopy",
  "IconEye",
  "IconEyeOff",
  "IconLock",
  "IconLockOpen",
  "IconFilter",
  "IconArrowsSort",
  "IconRefresh",
  "IconLoader",
  "IconAlertCircle",
  "IconAlertTriangle",
  "IconInfoCircle",
  "IconCircleCheck",
  "IconPhoto",
  "IconFile",
  "IconFolder",
];

/**
 * Default icon for new TablerIcon components
 */
export const defaultIconName = "IconStar";
