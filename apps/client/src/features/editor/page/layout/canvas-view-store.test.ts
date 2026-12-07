import { describe, it, expect, beforeEach } from "vite-plus/test";
import { useCanvasViewStore, DEFAULT_FRAME_WIDTH } from "./canvas-view-store";
import { FIT_PADDING, ZOOM_MIN } from "./zoom";

function reset() {
  useCanvasViewStore.setState({
    containerWidth: 0,
    containerHeight: 0,
    device: "desktop",
    frameWidth: DEFAULT_FRAME_WIDTH,
    zoom: 1,
    panX: 0,
    fitted: false,
    panning: false,
    hoveredNodeId: null,
    rects: {},
    textEdit: null,
    contextMenu: null,
  });
}

describe("canvas view store", () => {
  beforeEach(reset);

  it("fits the frame to the canvas the first time it is measured, and centres it", () => {
    useCanvasViewStore.getState().measure(720 + FIT_PADDING * 2, 600);
    const state = useCanvasViewStore.getState();
    expect(state.fitted).toBe(true);
    expect(state.zoom).toBe(0.5);
    // 1440 * 0.5 = 720 wide in a 816 px canvas: centred
    expect(state.panX).toBeCloseTo((816 - 720) / 2);
  });

  it("keeps a manual zoom when the canvas is resized afterwards", () => {
    const view = useCanvasViewStore.getState();
    view.measure(1000, 600);
    view.setZoom(2, 500);
    useCanvasViewStore.getState().measure(900, 600);
    expect(useCanvasViewStore.getState().zoom).toBe(2);
  });

  it("changes device and fits the new frame", () => {
    const view = useCanvasViewStore.getState();
    view.measure(800, 600);
    view.setDevice("mobile");
    const state = useCanvasViewStore.getState();
    expect(state.device).toBe("mobile");
    expect(state.frameWidth).toBe(375);
    expect(state.zoom).toBe(1);
  });

  it("takes a custom width inside the bounds", () => {
    useCanvasViewStore.getState().setDevice("custom", 99999);
    expect(useCanvasViewStore.getState().frameWidth).toBe(2560);
    useCanvasViewStore.getState().setDevice("custom", 500);
    expect(useCanvasViewStore.getState().frameWidth).toBe(500);
    expect(useCanvasViewStore.getState().device).toBe("custom");
  });

  it("steps the zoom and never goes below the minimum", () => {
    const view = useCanvasViewStore.getState();
    view.measure(1000, 600);
    view.setZoom(1);
    view.zoomStep(-1);
    expect(useCanvasViewStore.getState().zoom).toBe(0.75);
    for (let step = 0; step < 20; step++) useCanvasViewStore.getState().zoomStep(-1);
    expect(useCanvasViewStore.getState().zoom).toBe(ZOOM_MIN);
  });

  it("zooms with the wheel around the pointer", () => {
    const view = useCanvasViewStore.getState();
    view.measure(1000, 600);
    view.setZoom(1, 0);
    const before = useCanvasViewStore.getState();
    const pageXAtPointer = (400 - before.panX) / before.zoom;
    useCanvasViewStore.getState().zoomWheel(-100, 400);
    const after = useCanvasViewStore.getState();
    expect(after.zoom).toBeGreaterThan(1);
    expect((400 - after.panX) / after.zoom).toBeCloseTo(pageXAtPointer);
  });

  it("pans, clamped to the frame", () => {
    const view = useCanvasViewStore.getState();
    view.measure(800, 600);
    view.setZoom(2, 0);
    view.panBy(10_000);
    expect(useCanvasViewStore.getState().panX).toBe(0);
    view.panBy(-10_000);
    expect(useCanvasViewStore.getState().panX).toBeLessThan(0);
  });

  it("resets to 100% from any zoom", () => {
    const view = useCanvasViewStore.getState();
    view.measure(800, 600);
    view.setZoom(3);
    view.resetZoom();
    expect(useCanvasViewStore.getState().zoom).toBe(1);
  });

  it("opens and closes a context menu and clears the hover with it", () => {
    useCanvasViewStore.getState().setHovered("n1");
    useCanvasViewStore.getState().openContextMenu({ nodeId: "n1", x: 10, y: 20 });
    expect(useCanvasViewStore.getState().contextMenu).toEqual({ nodeId: "n1", x: 10, y: 20 });
    expect(useCanvasViewStore.getState().hoveredNodeId).toBeNull();
    useCanvasViewStore.getState().closeContextMenu();
    expect(useCanvasViewStore.getState().contextMenu).toBeNull();
  });

  it("opens an inline text edit at a given box", () => {
    const rect = { top: 1, left: 2, width: 3, height: 4 };
    const style = {
      fontFamily: "Inter",
      fontSize: "16px",
      fontWeight: "400",
      fontStyle: "normal",
      lineHeight: "24px",
      letterSpacing: "normal",
      textAlign: "start",
      textTransform: "none",
      color: "rgb(0, 0, 0)",
      paddingTop: "0px",
      paddingRight: "0px",
      paddingBottom: "0px",
      paddingLeft: "0px",
      borderRadius: "0px",
    };
    useCanvasViewStore.getState().openTextEdit({ nodeId: "n1", rect, style });
    expect(useCanvasViewStore.getState().textEdit?.nodeId).toBe("n1");
    useCanvasViewStore.getState().endTextEdit();
    expect(useCanvasViewStore.getState().textEdit).toBeNull();
  });
});
