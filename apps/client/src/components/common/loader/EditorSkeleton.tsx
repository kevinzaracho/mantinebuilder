/**
 * Editor Skeleton
 *
 * Full-page skeleton for the page editor with sidebar and inspector.
 */

import {
  Box,
  Center,
  MantineProvider,
  Paper,
  Skeleton,
  Stack,
  Group,
  useComputedColorScheme,
} from "@mantine/core";
import "@mantine/core/styles.css";

export function EditorSkeleton() {
  return (
    <MantineProvider defaultColorScheme="auto">
      <EditorSkeletonContent />
    </MantineProvider>
  );
}

function EditorSkeletonContent() {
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
      {/* Sidebar - Node tree */}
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
          {/* Header with back button and title */}
          <Group gap="sm">
            <Skeleton height={32} width={32} radius="sm" />
            <Skeleton height={24} width="60%" radius="sm" />
          </Group>

          {/* Page name */}
          <Skeleton height={20} width="40%" radius="sm" />

          {/* Tree nodes */}
          <Stack gap="xs" mt="md">
            <Skeleton height={32} radius="sm" />
            <Box pl="md">
              <Stack gap="xs">
                <Skeleton height={28} radius="sm" />
                <Skeleton height={28} radius="sm" />
                <Box pl="md">
                  <Stack gap="xs">
                    <Skeleton height={24} radius="sm" />
                    <Skeleton height={24} radius="sm" />
                  </Stack>
                </Box>
              </Stack>
            </Box>
            <Skeleton height={32} radius="sm" />
          </Stack>

          {/* Add component button */}
          <Skeleton height={36} radius="sm" mt="auto" />
        </Stack>
      </Paper>

      {/* Canvas */}
      <Box p="md" bg={scheme === "dark" ? "dark.7" : "gray.0"}>
        <Center h="100%">
          <Paper p="xl" radius="md" w="80%" maw={800} shadow="sm">
            <Stack gap="md">
              <Skeleton height={40} width="60%" radius="sm" />
              <Skeleton height={20} width="80%" radius="sm" />
              <Skeleton height={20} width="70%" radius="sm" />
              <Skeleton height={100} radius="md" mt="md" />
              <Group>
                <Skeleton height={36} width={100} radius="sm" />
                <Skeleton height={36} width={100} radius="sm" />
              </Group>
            </Stack>
          </Paper>
        </Center>
      </Box>

      {/* Inspector */}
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
          {/* Component header */}
          <Group gap="sm">
            <Skeleton height={32} width={32} radius="sm" />
            <Skeleton height={24} width="50%" radius="sm" />
          </Group>

          {/* Property sections */}
          <Stack gap="lg" mt="md">
            {/* Section 1 */}
            <Box>
              <Skeleton height={18} width="30%" radius="sm" mb="xs" />
              <Stack gap="xs">
                <Skeleton height={32} radius="sm" />
                <Skeleton height={32} radius="sm" />
              </Stack>
            </Box>

            {/* Section 2 */}
            <Box>
              <Skeleton height={18} width="40%" radius="sm" mb="xs" />
              <Stack gap="xs">
                <Skeleton height={32} radius="sm" />
                <Skeleton height={32} radius="sm" />
                <Skeleton height={32} radius="sm" />
              </Stack>
            </Box>

            {/* Section 3 */}
            <Box>
              <Skeleton height={18} width="35%" radius="sm" mb="xs" />
              <Skeleton height={60} radius="sm" />
            </Box>
          </Stack>
        </Stack>
      </Paper>
    </Box>
  );
}
