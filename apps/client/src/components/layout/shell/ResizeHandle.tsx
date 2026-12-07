import { Box } from "@mantine/core";
import { useId } from "react";

interface ResizeHandleProps {
  /** Which side of the panel the handle is on */
  side: "left" | "right";
  /** Handler for starting the resize */
  onMouseDown: (e: React.MouseEvent) => void;
  /** Handler for resetting to default width */
  onDoubleClick?: () => void;
  /** Whether currently resizing */
  isResizing?: boolean;
}

/**
 * A draggable handle for resizing panels
 */
export function ResizeHandle({ side, onMouseDown, onDoubleClick, isResizing }: ResizeHandleProps) {
  const id = useId().replace(/:/g, "");
  const containerId = `resize-handle-container-${id}`;
  const lineId = `resize-handle-line-${id}`;

  return (
    <Box
      onMouseDown={onMouseDown}
      onDoubleClick={onDoubleClick}
      pos="absolute"
      top={0}
      bottom={0}
      w="8px"
      id={containerId}
      style={{
        cursor: "col-resize",
        zIndex: 100,
        // Center the handle on the edge of the panel
        ...(side === "right" ? { right: "-4px" } : { left: "-4px" }),
      }}
    >
      {/* Visual indicator line */}
      <Box
        pos="absolute"
        top={0}
        bottom={0}
        left="50%"
        w="1px"
        id={lineId}
        data-resizing={isResizing || undefined}
        style={{
          transform: "translateX(-50%)",
          transition: "background-color 150ms ease",
          backgroundColor: "light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))",
        }}
      />
      <style>
        {`
          #${containerId}:hover #${lineId},
          #${lineId}[data-resizing] {
            background-color: var(--mantine-primary-color-filled) !important;
          }
        `}
      </style>
    </Box>
  );
}
