import type { SVGProps } from "react";

export interface MantineBuilderIconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  /** Icon size (width & height). Default: 24 */
  size?: number | string;
  /** Stroke color. Default: "currentColor" */
  color?: string;
  /** Stroke width. Default: 2 */
  strokeWidth?: number;
}

/**
 * Mantine Builder brand icon — hexagon with letter "O".
 *
 * Renders as a stroke-only SVG that inherits color from its parent
 * when `color` is not specified (uses `currentColor`).
 */
export function MantineBuilderIcon({
  size = 24,
  color = "currentColor",
  strokeWidth = 2,
  ...props
}: MantineBuilderIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M19.875 6.27a2.225 2.225 0 0 1 1.125 1.948v7.284c0 .809 -.443 1.555 -1.158 1.948l-6.75 4.27a2.269 2.269 0 0 1 -2.184 0l-6.75 -4.27a2.225 2.225 0 0 1 -1.158 -1.948v-7.285c0 -.809 .443 -1.554 1.158 -1.947l6.75 -3.98a2.33 2.33 0 0 1 2.25 0l6.75 3.98h-.033" />
      <path d="M12 8a2 2 0 0 1 2 2v4a2 2 0 1 1 -4 0v-4a2 2 0 0 1 2 -2" />
    </svg>
  );
}
