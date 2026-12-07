import { describe, it, expect } from "vite-plus/test";
import { frameRectToView, isOnScreen, placeToolbar } from "./overlay-geometry";

describe("frameRectToView", () => {
  it("scales the rect by the zoom and shifts it by the pan", () => {
    const view = frameRectToView(
      { top: 10, left: 20, width: 100, height: 50 },
      {
        zoom: 0.5,
        panX: 100,
      },
    );
    expect(view).toEqual({ left: 110, top: 5, width: 50, height: 25 });
  });
});

describe("placeToolbar", () => {
  const viewport = { width: 800, height: 600 };
  const toolbar = { width: 200, height: 40 };

  it("sits above the anchor, centred, when there is room", () => {
    const anchor = { left: 300, top: 200, width: 100, height: 80 };
    expect(placeToolbar(anchor, viewport, toolbar)).toEqual({ left: 250, top: 152 });
  });

  it("goes below the anchor when it would leave the top of the viewport", () => {
    const anchor = { left: 300, top: 10, width: 100, height: 80 };
    expect(placeToolbar(anchor, viewport, toolbar)).toEqual({ left: 250, top: 98 });
  });

  it("keeps the toolbar inside the viewport horizontally", () => {
    const anchor = { left: -50, top: 200, width: 20, height: 20 };
    expect(placeToolbar(anchor, viewport, toolbar).left).toBe(0);
    const right = { left: 780, top: 200, width: 20, height: 20 };
    expect(placeToolbar(right, viewport, toolbar).left).toBe(600);
  });
});

describe("isOnScreen", () => {
  it("is true for a rect that touches the viewport and false for one scrolled away", () => {
    const viewport = { width: 800, height: 600 };
    expect(isOnScreen({ left: 10, top: 10, width: 10, height: 10 }, viewport)).toBe(true);
    expect(isOnScreen({ left: 10, top: -200, width: 10, height: 100 }, viewport)).toBe(false);
    expect(isOnScreen({ left: 10, top: 700, width: 10, height: 10 }, viewport)).toBe(false);
  });
});
