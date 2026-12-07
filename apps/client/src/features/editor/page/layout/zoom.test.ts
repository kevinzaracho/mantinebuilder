import { describe, it, expect } from "vite-plus/test";
import {
  FIT_PADDING,
  ZOOM_MAX,
  ZOOM_MIN,
  centeredPanX,
  clampPanX,
  clampZoom,
  fitZoom,
  formatZoom,
  nextZoomStep,
  wheelZoom,
  zoomAtAnchor,
} from "./zoom";

describe("clampZoom", () => {
  it("keeps the zoom between the limits and falls back to 100% for junk", () => {
    expect(clampZoom(0.01)).toBe(ZOOM_MIN);
    expect(clampZoom(9)).toBe(ZOOM_MAX);
    expect(clampZoom(1.5)).toBe(1.5);
    expect(clampZoom(Number.NaN)).toBe(1);
  });
});

describe("nextZoomStep", () => {
  it("walks up and down the steps from any zoom", () => {
    expect(nextZoomStep(1, 1)).toBe(1.25);
    expect(nextZoomStep(1, -1)).toBe(0.75);
    expect(nextZoomStep(0.8, 1)).toBe(1);
    expect(nextZoomStep(0.8, -1)).toBe(0.75);
  });

  it("stops at the ends", () => {
    expect(nextZoomStep(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
    expect(nextZoomStep(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
  });
});

describe("wheelZoom", () => {
  it("zooms in for a negative delta and out for a positive one", () => {
    expect(wheelZoom(1, -100)).toBeGreaterThan(1);
    expect(wheelZoom(1, 100)).toBeLessThan(1);
  });

  it("ignores empty deltas and limits a single big delta", () => {
    expect(wheelZoom(1, 0)).toBe(1);
    expect(wheelZoom(1, 5000)).toBeCloseTo(wheelZoom(1, 200));
    expect(wheelZoom(ZOOM_MAX, -500)).toBe(ZOOM_MAX);
  });
});

describe("fitZoom", () => {
  it("fits the frame width inside the padding and never enlarges past 100%", () => {
    expect(fitZoom(1000 + FIT_PADDING * 2, 1000)).toBe(1);
    expect(fitZoom(720 + FIT_PADDING * 2, 1440)).toBe(0.5);
    expect(fitZoom(100, 1440)).toBe(ZOOM_MIN);
  });

  it("returns 100% before the canvas has a size", () => {
    expect(fitZoom(0, 1440)).toBe(1);
    expect(fitZoom(800, 0)).toBe(1);
  });
});

describe("clampPanX", () => {
  it("centres a frame that is narrower than the canvas", () => {
    expect(clampPanX(500, 1000, 400, 1)).toBe(300);
    expect(centeredPanX(1000, 400, 1)).toBe(300);
  });

  it("keeps a wider frame from leaving the canvas", () => {
    // 1440 px frame at 100% in a 1000 px canvas: the pan lives in [-440, 0]
    expect(clampPanX(50, 1000, 1440, 1)).toBe(0);
    expect(clampPanX(-900, 1000, 1440, 1)).toBe(-440);
    expect(clampPanX(-100, 1000, 1440, 1)).toBe(-100);
  });
});

describe("zoomAtAnchor", () => {
  it("keeps the page point under the anchor where it was", () => {
    const view = { zoom: 1, panX: -200 };
    const anchorX = 400;
    const pageBefore = (anchorX - view.panX) / view.zoom;
    const next = zoomAtAnchor(view, 2, anchorX, 1000, 1440);
    const pageAfter = (anchorX - next.panX) / next.zoom;
    expect(next.zoom).toBe(2);
    expect(pageAfter).toBeCloseTo(pageBefore);
  });

  it("clamps the pan that comes out of the zoom", () => {
    const next = zoomAtAnchor({ zoom: 1, panX: 0 }, 0.1, 0, 1000, 1440);
    expect(next.zoom).toBe(0.1);
    // Narrower than the canvas now, so it is centred
    expect(next.panX).toBeCloseTo((1000 - 144) / 2);
  });
});

describe("formatZoom", () => {
  it("rounds to whole percent", () => {
    expect(formatZoom(1)).toBe("100%");
    expect(formatZoom(0.375)).toBe("38%");
    expect(formatZoom(0.1)).toBe("10%");
  });
});
