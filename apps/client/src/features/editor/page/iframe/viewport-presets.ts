// ─── Viewport Presets ──────────────────────────────────────────────────

export interface ViewportPreset {
  label: string;
  width: number | null; // null = 100% (responsive)
  icon?: string;
}

export const VIEWPORT_PRESETS: ViewportPreset[] = [
  { label: "Desktop", width: null },
  { label: "Tablet", width: 768 },
  { label: "Mobile", width: 375 },
];

// ─── Device frames of the page editor ──────────────────────────────────
// The editor draws the page in a frame of a fixed device width and zooms the frame to fit, so the
// layout of the page does not change while the user zooms.

export type DeviceId = "desktop" | "tablet" | "mobile" | "custom";

export interface DevicePreset {
  id: Exclude<DeviceId, "custom">;
  width: number;
}

export const DEVICE_PRESETS: readonly DevicePreset[] = [
  { id: "desktop", width: 1440 },
  { id: "tablet", width: 768 },
  { id: "mobile", width: 375 },
];

export const CUSTOM_WIDTH_BOUNDS = { min: 280, max: 2560 } as const;

/** The frame width of a device, with a custom width kept inside the bounds */
export function clampDeviceWidth(width: number): number {
  if (!Number.isFinite(width)) return DEVICE_PRESETS[0]?.width ?? CUSTOM_WIDTH_BOUNDS.min;
  return Math.round(Math.min(CUSTOM_WIDTH_BOUNDS.max, Math.max(CUSTOM_WIDTH_BOUNDS.min, width)));
}

/** The frame width of a preset device id, or null for a custom width */
export function presetWidth(id: DeviceId): number | null {
  return DEVICE_PRESETS.find((preset) => preset.id === id)?.width ?? null;
}
