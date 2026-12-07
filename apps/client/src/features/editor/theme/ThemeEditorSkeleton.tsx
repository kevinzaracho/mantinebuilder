import { Group, Paper, Skeleton, Stack } from "@mantine/core";
import { ALL_THEME_SECTIONS } from "./types";

export function ThemeEditorSkeleton() {
  return (
    <Stack gap="sm">
      {ALL_THEME_SECTIONS.map((section) => (
        <Paper key={section} shadow="xs" p="xs">
          <Stack gap="xs">
            {/* Header row - simulating section title and expand button */}
            <Group justify="space-between">
              <Group gap="xs">
                <Skeleton circle height={24} width={24} />
                <Skeleton height={16} width={120} radius="sm" />
              </Group>
              <Skeleton circle height={20} width={20} />
            </Group>

            {/* Content rows - simulating options */}
            <Stack gap="xs" pl="sm">
              <Group justify="space-between">
                <Skeleton height={14} width="40%" radius="sm" />
                <Skeleton height={28} width={80} radius="sm" />
              </Group>
              <Group justify="space-between">
                <Skeleton height={14} width="35%" radius="sm" />
                <Skeleton height={28} width={100} radius="sm" />
              </Group>
            </Stack>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}
