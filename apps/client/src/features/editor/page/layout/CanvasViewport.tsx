/**
 * The canvas viewport: the page frame, zoomed and panned, with the overlays drawn over it.
 *
 * The frame is a stage positioned at the top left and transformed (translate + scale), so zoom
 * and pan never re-layout the page. Ctrl/Cmd + wheel zooms around the pointer; Space + drag pans.
 * While Space is held a transparent layer takes the pointer, because the frame would otherwise
 * swallow the drag.
 */

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { Box } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useCanvasViewStore } from "./canvas-view-store";

export interface CanvasViewportProps {
  /** The page frame (the canvas iframe and what must zoom with it) */
  stage: ReactNode;
  /** Overlays drawn in viewport coordinates (outlines, toolbars, menus) */
  children?: ReactNode;
}

export function CanvasViewport({ stage, children }: CanvasViewportProps) {
  const { t } = useTranslation("editor");
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number } | null>(null);

  const frameWidth = useCanvasViewStore((s) => s.frameWidth);
  const zoom = useCanvasViewStore((s) => s.zoom);
  const panX = useCanvasViewStore((s) => s.panX);
  const containerHeight = useCanvasViewStore((s) => s.containerHeight);
  const panning = useCanvasViewStore((s) => s.panning);
  const measure = useCanvasViewStore((s) => s.measure);
  const zoomWheel = useCanvasViewStore((s) => s.zoomWheel);
  const panBy = useCanvasViewStore((s) => s.panBy);
  const setPanning = useCanvasViewStore((s) => s.setPanning);

  // The viewport measures itself: it fits the frame on the first real size, and keeps the pan
  // inside the frame afterwards
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    measure(element.clientWidth, element.clientHeight);
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) measure(box.width, box.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  // Ctrl/Cmd + wheel (and a trackpad pinch) zooms around the pointer, over the frame too (the frame
  // forwards its own wheel events). A plain wheel scrolls the page, as usual.
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      zoomWheel(event.deltaY, event.clientX - box.left);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoomWheel]);

  // Space held, then the window loses focus: the key-up never arrives, so the pan ends here
  useEffect(() => {
    const stop = () => setPanning(false);
    window.addEventListener("blur", stop);
    return () => window.removeEventListener("blur", stop);
  }, [setPanning]);

  const onPanDown = (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = { x: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPanMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    drag.x = event.clientX;
    panBy(dx);
  };
  const onPanUp = (event: PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <Box
      ref={viewportRef}
      component="section"
      aria-label={t("stage.region")}
      style={{
        position: "relative",
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        backgroundColor: "light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-8))",
        backgroundImage:
          "radial-gradient(light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-5)) 1px, transparent 1px)",
        backgroundSize: `${Math.max(8, 16 * zoom)}px ${Math.max(8, 16 * zoom)}px`,
        backgroundPosition: `${panX}px 0`,
      }}
    >
      <Box
        data-testid="canvas-stage"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: frameWidth,
          height: containerHeight > 0 ? containerHeight / zoom : 0,
          transform: `translate3d(${panX}px, 0, 0) scale(${zoom})`,
          transformOrigin: "0 0",
          willChange: "transform",
        }}
      >
        {stage}
      </Box>

      {children}

      {panning && (
        <div
          data-testid="canvas-pan-layer"
          role="presentation"
          onPointerDown={onPanDown}
          onPointerMove={onPanMove}
          onPointerUp={onPanUp}
          onPointerCancel={onPanUp}
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 30,
            cursor: "grab",
          }}
        />
      )}
    </Box>
  );
}
