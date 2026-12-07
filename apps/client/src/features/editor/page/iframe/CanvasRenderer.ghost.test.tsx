import { describe, it, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { act, render } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { wrapMessage, type CanvasGhost, type ParentToCanvasMessage } from "@renderer/canvas-bridge";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import { CanvasRenderer } from "./CanvasRenderer";

// The canvas measures itself with ResizeObserver, which jsdom does not have.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/** A message from the editor to the canvas, delivered the way the browser delivers it. */
function fromEditor(payload: ParentToCanvasMessage): void {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: wrapMessage(payload),
      origin: window.location.origin,
    }),
  );
}

const PAGE: PageNode[] = [
  { id: "real-title", type: "Title", props: { children: "Real" } },
  { id: "real-text", type: "Text", props: { children: "Stays" } },
];

const GHOST: CanvasGhost = {
  parentId: null,
  index: 1,
  replacesId: null,
  nodes: [{ id: "ghost-1", type: "Title", props: { children: "Preview" } }],
};

function renderCanvasWithPage() {
  const result = render(
    <MantineProvider>
      <CanvasRenderer />
    </MantineProvider>,
  );
  act(() => {
    fromEditor({
      type: "CANVAS_INIT",
      nodesJson: PAGE,
      themeJson: null,
      canvasBackground: "var(--mantine-color-body)",
      colorScheme: "light",
      fontFamilyMap: {},
    });
  });
  return result;
}

describe("CanvasRenderer ghost preview", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("draws the ghost where it lands, dimmed and out of reach, and leaves the page alone", () => {
    const { container } = renderCanvasWithPage();
    expect(container.querySelector("[data-ghost-preview]")).toBeNull();

    act(() => fromEditor({ type: "CANVAS_SET_GHOST", ghost: GHOST }));

    const ghost = container.querySelector<HTMLElement>("[data-ghost-preview]");
    expect(ghost).not.toBeNull();
    expect(ghost?.textContent).toBe("Preview");
    expect(ghost?.style.opacity).toBe("0.45");
    expect(ghost?.style.pointerEvents).toBe("none");
    expect(ghost?.getAttribute("aria-hidden")).toBe("true");
    expect(ghost?.hasAttribute("inert")).toBe(true);
    // The ghost is never selectable: it has no editor id.
    expect(ghost?.hasAttribute("data-node-id")).toBe(false);
    // It sits between the two real nodes, at index 1.
    const order = [...container.querySelectorAll("[data-node-id]")].map((element) =>
      element.getAttribute("data-node-id"),
    );
    expect(order).toEqual(["real-title", "real-text"]);
    expect(container.textContent).toContain("Preview");
  });

  it("removes the ghost when the editor clears it", () => {
    const { container } = renderCanvasWithPage();
    act(() => fromEditor({ type: "CANVAS_SET_GHOST", ghost: GHOST }));
    act(() => fromEditor({ type: "CANVAS_SET_GHOST", ghost: null }));
    expect(container.querySelector("[data-ghost-preview]")).toBeNull();
    expect(container.textContent).not.toContain("Preview");
  });

  it("hides the node a replacement previews over, and keeps its neighbours", () => {
    const { container } = renderCanvasWithPage();
    act(() =>
      fromEditor({
        type: "CANVAS_SET_GHOST",
        ghost: {
          parentId: null,
          index: null,
          replacesId: "real-title",
          nodes: [{ id: "ghost-1", type: "Title", props: { children: "Swapped" } }],
        },
      }),
    );
    expect(container.textContent).not.toContain("Real");
    expect(container.textContent).toContain("Swapped");
    expect(container.textContent).toContain("Stays");
  });
});
