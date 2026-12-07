/**
 * Shell Skeleton
 *
 * Full-page skeleton that mimics the Shell layout structure.
 * Used as a loading fallback when navigating to pages with Shell.
 */

import {
  Box,
  MantineProvider,
  Paper,
  Skeleton,
  Stack,
  useComputedColorScheme,
} from "@mantine/core";
import "@mantine/core/styles.css";

export function ShellSkeleton() {
  return (
    <MantineProvider defaultColorScheme="auto">
      <ShellSkeletonContent />
    </MantineProvider>
  );
}

function ShellSkeletonContent() {
  const scheme = useComputedColorScheme();
  const bgColor = scheme === "light" ? "gray.1" : "dark.8";

  return (
    <Box
      display="grid"
      style={{
        gridTemplateColumns: "20rem 1fr 22rem",
        height: "100dvh",
        width: "100dvw",
      }}
    >
      {/* Sidebar skeleton */}
      <Paper
        bg={bgColor}
        withBorder
        radius={0}
        p="md"
        style={{
          borderLeft: "none",
          borderTop: "none",
          borderBottom: "none",
        }}
      >
        <Stack gap="md">
          {/* Logo area */}
          <Skeleton height={40} width="70%" radius="sm" />

          {/* Navigation items */}
          <Stack gap="xs" mt="lg">
            <Skeleton height={36} radius="sm" />
            <Skeleton height={36} radius="sm" />
            <Skeleton height={36} radius="sm" />
            <Skeleton height={36} width="80%" radius="sm" />
          </Stack>

          {/* Section header */}
          <Skeleton height={20} width="40%" mt="xl" radius="sm" />

          {/* More items */}
          <Stack gap="xs">
            <Skeleton height={32} radius="sm" />
            <Skeleton height={32} radius="sm" />
            <Skeleton height={32} width="60%" radius="sm" />
          </Stack>
        </Stack>
      </Paper>

      {/* Main content skeleton */}
      <Box p="md">
        <Stack gap="md">
          <Skeleton height={32} width="200px" radius="sm" />
          <Skeleton height={200} radius="md" />
          <Skeleton height={150} radius="md" />
        </Stack>
      </Box>

      {/* Aside skeleton */}
      <Paper
        bg={bgColor}
        withBorder
        radius={0}
        p="md"
        style={{
          borderRight: "none",
          borderTop: "none",
          borderBottom: "none",
        }}
      >
        <Stack gap="md">
          <Skeleton height={28} width="50%" radius="sm" />
          <Stack gap="xs">
            <Skeleton height={80} radius="md" />
            <Skeleton height={80} radius="md" />
            <Skeleton height={80} radius="md" />
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
