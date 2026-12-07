import { useState, useCallback, useEffect, useRef } from "react";

interface UseResizablePanelOptions {
  /** Minimum width in pixels */
  minWidth: number;
  /** Maximum width in pixels */
  maxWidth: number;
  /** Default/initial width in pixels */
  defaultWidth: number;
  /** localStorage key for persisting width */
  storageKey: string;
  /** Which side the panel is on (affects drag direction) */
  side: "left" | "right";
}

interface UseResizablePanelReturn {
  /** Current width in pixels */
  width: number;
  /** Whether the panel is currently being resized */
  isResizing: boolean;
  /** Start resizing - attach to mousedown on resize handle */
  startResizing: (e: React.MouseEvent) => void;
  /** Reset width to default */
  resetWidth: () => void;
}

/**
 * Hook to handle resizable panel logic with persistence
 */
export function useResizablePanel({
  minWidth,
  maxWidth,
  defaultWidth,
  storageKey,
  side,
}: UseResizablePanelOptions): UseResizablePanelReturn {
  // Load initial width from localStorage or use default
  const getInitialWidth = (): number => {
    if (typeof window === "undefined") return defaultWidth;
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed >= minWidth && parsed <= maxWidth) {
        return parsed;
      }
    }
    return defaultWidth;
  };

  const [width, setWidth] = useState(getInitialWidth);
  const [isResizing, setIsResizing] = useState(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  // Save width to localStorage when it changes
  useEffect(() => {
    localStorage.setItem(storageKey, String(width));
  }, [width, storageKey]);

  const startResizing = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsResizing(true);
      startXRef.current = e.clientX;
      startWidthRef.current = width;
    },
    [width],
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isResizing) return;

      const deltaX = e.clientX - startXRef.current;
      // For left panel: moving right increases width
      // For right panel: moving left increases width
      const newWidth =
        side === "left" ? startWidthRef.current + deltaX : startWidthRef.current - deltaX;

      const clampedWidth = Math.min(Math.max(newWidth, minWidth), maxWidth);
      setWidth(clampedWidth);
    },
    [isResizing, side, minWidth, maxWidth],
  );

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
  }, []);

  // Add/remove global event listeners for drag
  useEffect(() => {
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      // Prevent text selection while dragging
      document.body.style.userSelect = "none";
      document.body.style.cursor = "col-resize";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [isResizing, handleMouseMove, handleMouseUp]);

  const resetWidth = useCallback(() => {
    setWidth(defaultWidth);
  }, [defaultWidth]);

  return {
    width,
    isResizing,
    startResizing,
    resetWidth,
  };
}
