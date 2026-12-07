/**
 * TablerIcon Component
 *
 * A wrapper component for rendering Tabler icons dynamically.
 * This is a custom component (not part of Mantine) that allows
 * users to select and configure icons from the Tabler Icons library.
 */

import { createElement } from "react";
import { getTablerIcon, defaultIconName } from "../tabler-icons";

export interface TablerIconProps {
  /** Icon name (e.g., "IconUser", "IconHome") */
  icon?: string;
  /** Icon color - any valid CSS color value */
  color?: string;
  /** Icon size - CSS font-size value (e.g., "1rem", "24px") */
  size?: string | number;
  /** Stroke width */
  strokeWidth?: number;
  /** Additional class name */
  className?: string;
  /** Inline styles */
  style?: React.CSSProperties;
}

/**
 * TablerIcon - Renders a Tabler icon dynamically
 *
 * This component is designed to be used in the page editor,
 * allowing users to add icons to their designs.
 *
 * Note: Refs are not forwarded because Tabler Icons use a special
 * Icon type that is not compatible with SVGSVGElement refs.
 */
export function TablerIcon({
  icon = defaultIconName,
  color = "currentColor",
  size = "1em",
  strokeWidth = 2,
  className,
  style,
  ...rest
}: TablerIconProps) {
  const IconComponent = getTablerIcon(icon);

  if (!IconComponent) {
    // Fallback to a placeholder if icon not found
    const FallbackIcon = getTablerIcon(defaultIconName);
    if (!FallbackIcon) {
      return null;
    }
    return createElement(FallbackIcon, {
      size,
      stroke: String(strokeWidth),
      color,
      className,
      style: { ...style, color },
      ...rest,
    });
  }

  return createElement(IconComponent, {
    size,
    stroke: String(strokeWidth),
    color,
    className,
    style: { ...style, color },
    ...rest,
  });
}
