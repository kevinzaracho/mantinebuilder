/**
 * Lazy-loaded Icon Controls
 *
 * These controls are loaded lazily because they import the full Tabler icons library,
 * which adds significant bundle size. By lazy loading them, we reduce the initial
 * chunk size of the PageEditor.
 */

import { lazy, Suspense } from "react";
import { Skeleton, Group, Box, Text } from "@mantine/core";

// Lazy load the heavy icon controls
const LazyIconPropControl = lazy(() =>
  import("./IconPropControl").then((m) => ({ default: m.IconPropControl })),
);

const LazySlotPropControl = lazy(() =>
  import("./SlotPropControl").then((m) => ({ default: m.SlotPropControl })),
);

// Loading fallback
function ControlSkeleton({ label }: { label?: string }) {
  return (
    <Group justify="space-between" wrap="nowrap">
      {label && (
        <Box style={{ minWidth: 0 }}>
          <Text size="sm">{label}</Text>
        </Box>
      )}
      <Skeleton height={28} width={100} radius="sm" />
    </Group>
  );
}

// Re-export types
export type { SlotValue } from "./SlotPropControl";

// Wrapped components with Suspense
interface IconPropControlProps {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
}

export function IconPropControlLazy(props: IconPropControlProps) {
  return (
    <Suspense fallback={<ControlSkeleton label={props.label} />}>
      <LazyIconPropControl {...props} />
    </Suspense>
  );
}

interface SlotValue {
  type: "TablerIcon";
  props: {
    icon: string;
    color?: string;
    size?: string;
    strokeWidth?: number;
  };
}

interface SlotPropControlProps {
  label: string;
  value: SlotValue | undefined;
  onChange: (value: SlotValue | undefined) => void;
  description?: string;
}

export function SlotPropControlLazy(props: SlotPropControlProps) {
  return (
    <Suspense fallback={<ControlSkeleton label={props.label} />}>
      <LazySlotPropControl {...props} />
    </Suspense>
  );
}
