import { describe, it, expect } from "vite-plus/test";
import {
  LEFT_PANEL_BOUNDS,
  RIGHT_PANEL_BOUNDS,
  clampPanelWidth,
  parseStoredWidth,
  widthAfterDrag,
} from "./panel-layout";

describe("clampPanelWidth", () => {
  it("keeps widths inside the bounds and rounds them", () => {
    expect(clampPanelWidth(100, LEFT_PANEL_BOUNDS)).toBe(LEFT_PANEL_BOUNDS.min);
    expect(clampPanelWidth(9999, LEFT_PANEL_BOUNDS)).toBe(LEFT_PANEL_BOUNDS.max);
    expect(clampPanelWidth(301.6, LEFT_PANEL_BOUNDS)).toBe(302);
  });

  it("uses the fallback for values that are not numbers", () => {
    expect(clampPanelWidth(Number.NaN, RIGHT_PANEL_BOUNDS)).toBe(RIGHT_PANEL_BOUNDS.fallback);
  });
});

describe("parseStoredWidth", () => {
  it("reads a stored width and falls back when the value is missing or broken", () => {
    expect(parseStoredWidth("340", LEFT_PANEL_BOUNDS)).toBe(340);
    expect(parseStoredWidth(null, LEFT_PANEL_BOUNDS)).toBe(LEFT_PANEL_BOUNDS.fallback);
    expect(parseStoredWidth("", LEFT_PANEL_BOUNDS)).toBe(LEFT_PANEL_BOUNDS.fallback);
    expect(parseStoredWidth("wide", LEFT_PANEL_BOUNDS)).toBe(LEFT_PANEL_BOUNDS.fallback);
  });

  it("clamps a stored width that is out of range", () => {
    expect(parseStoredWidth("5000", RIGHT_PANEL_BOUNDS)).toBe(RIGHT_PANEL_BOUNDS.max);
  });
});

describe("widthAfterDrag", () => {
  it("grows the left panel when dragged right and the right panel when dragged left", () => {
    expect(widthAfterDrag(300, 40, "left", LEFT_PANEL_BOUNDS)).toBe(340);
    expect(widthAfterDrag(320, -40, "right", RIGHT_PANEL_BOUNDS)).toBe(360);
    expect(widthAfterDrag(320, 40, "right", RIGHT_PANEL_BOUNDS)).toBe(280);
  });
});
