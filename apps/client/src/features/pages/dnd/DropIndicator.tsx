/**
 * Drop Indicator
 *
 * Visual indicator for drag and drop operations.
 * Shows a line or highlight where the dragged item will be dropped.
 * Uses Framer Motion for smooth animations.
 */

import { motion, AnimatePresence } from "motion/react";
import { Box } from "@mantine/core";

interface DropIndicatorProps {
  /** Whether this indicator is currently shown */
  visible: boolean;
  /** Position relative to the node */
  position: "before" | "after" | "inside";
  /** Whether the drop is valid */
  isValid: boolean;
  /** Depth level for proper indentation */
  depth?: number;
}

/**
 * Line indicator for before/after positions
 */
function LineIndicator({ isValid }: { isValid: boolean }) {
  return (
    <motion.div
      initial={{ scaleX: 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      exit={{ scaleX: 0, opacity: 0 }}
      transition={{
        duration: 0.15,
        ease: "easeOut",
      }}
      style={{
        position: "absolute",
        left: "0",
        right: "0",
        height: "2px",
        backgroundColor: isValid ? "var(--mantine-color-blue-5)" : "var(--mantine-color-red-5)",
        borderRadius: "1px",
        transformOrigin: "left",
        zIndex: 10,
        pointerEvents: "none",
      }}
    >
      {/* Dot at the start of the line */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0 }}
        transition={{ duration: 0.1, delay: 0.05 }}
        style={{
          position: "absolute",
          left: "-3px",
          top: "-3px",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          backgroundColor: isValid ? "var(--mantine-color-blue-5)" : "var(--mantine-color-red-5)",
        }}
      />
    </motion.div>
  );
}

/**
 * Highlight indicator for inside position
 */
function InsideIndicator({ isValid }: { isValid: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: "var(--mantine-radius-sm)",
        border: `2px solid ${
          isValid ? "var(--mantine-color-blue-5)" : "var(--mantine-color-red-5)"
        }`,
        backgroundColor: isValid
          ? "var(--mantine-color-blue-light)"
          : "var(--mantine-color-red-light)",
        pointerEvents: "none",
        zIndex: 5,
      }}
    />
  );
}

export function DropIndicator({ visible, position, isValid }: DropIndicatorProps) {
  return (
    <AnimatePresence>
      {visible && position === "before" && (
        <Box
          key="indicator-before"
          style={{
            position: "absolute",
            top: "-6px",
            left: 0,
            right: 0,
            height: 0,
            zIndex: 10,
          }}
        >
          <LineIndicator isValid={isValid} />
        </Box>
      )}

      {visible && position === "after" && (
        <Box
          key="indicator-after"
          style={{
            position: "absolute",
            bottom: "-6px",
            left: 0,
            right: 0,
            height: 0,
            zIndex: 10,
          }}
        >
          <LineIndicator isValid={isValid} />
        </Box>
      )}

      {visible && position === "inside" && (
        <InsideIndicator key="indicator-inside" isValid={isValid} />
      )}
    </AnimatePresence>
  );
}
