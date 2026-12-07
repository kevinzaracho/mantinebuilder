/**
 * The handle between a side panel and the canvas. Drag it with the mouse, or focus it and use the
 * arrow keys (a focusable separator, announced with its width). Double click resets the width.
 */

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Box } from "@mantine/core";
import { useTranslation } from "react-i18next";
import "./editor-layout.css";
import {
  LEFT_PANEL_BOUNDS,
  PANEL_RESIZE_STEP,
  RIGHT_PANEL_BOUNDS,
  widthAfterDrag,
  type PanelBounds,
} from "./panel-layout";

export interface SplitterProps {
  /** The panel this handle resizes: the handle sits on its inner edge */
  side: "left" | "right";
  width: number;
  onResize: (width: number) => void;
}

export function Splitter({ side, width, onResize }: SplitterProps) {
  const { t } = useTranslation("editor");
  const bounds: PanelBounds = side === "left" ? LEFT_PANEL_BOUNDS : RIGHT_PANEL_BOUNDS;
  const drag = useRef<{ x: number; width: number } | null>(null);
  const label = side === "left" ? t("layout.resizeLeft") : t("layout.resizeRight");

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: event.clientX, width };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    onResize(widthAfterDrag(start.width, event.clientX - start.x, side, bounds));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // The arrows move the handle on screen, exactly as a drag would: the width follows the drag
    // rule of the side (the right panel grows when the handle moves left)
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? PANEL_RESIZE_STEP : -PANEL_RESIZE_STEP;
    onResize(widthAfterDrag(width, delta, side, bounds));
  };

  // A focusable separator is the ARIA window-splitter pattern: there is no native element for it
  return (
    <Box
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      tabIndex={0}
      title={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={() => onResize(bounds.fallback)}
      onKeyDown={onKeyDown}
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        [side === "left" ? "right" : "left"]: -3,
        width: 6,
        cursor: "col-resize",
        zIndex: 10,
        touchAction: "none",
      }}
      className="editor-splitter"
    />
  );
}
