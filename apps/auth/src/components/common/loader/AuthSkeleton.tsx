/**
 * Auth Skeleton
 *
 * Skeleton for auth pages (login, register, etc.)
 * Used as fallback inside AuthLayout - no background needed since layout provides it
 */

import {
  MantineProvider,
  Paper,
  Skeleton,
  Stack,
  Center,
  useComputedColorScheme,
} from "@mantine/core";
import "@mantine/core/styles.css";

export function AuthSkeleton() {
  return (
    <MantineProvider defaultColorScheme="auto">
      <AuthSkeletonContent />
    </MantineProvider>
  );
}

function AuthSkeletonContent() {
  const scheme = useComputedColorScheme();

  return (
    <Paper
      p="xl"
      radius="lg"
      w={400}
      maw="calc(100vw - 2rem)"
      shadow="xl"
      style={{
        background: scheme === "dark" ? "var(--mantine-color-dark-6)" : "white",
      }}
    >
      <Stack gap="lg">
        {/* Logo */}
        <Center>
          <Skeleton height={48} width={200} radius="sm" />
        </Center>

        {/* Title */}
        <Skeleton height={28} width="60%" mx="auto" radius="sm" />

        {/* Form fields */}
        <Stack gap="md" mt="md">
          <Skeleton height={36} radius="sm" />
          <Skeleton height={36} radius="sm" />
        </Stack>

        {/* Button */}
        <Skeleton height={42} radius="sm" mt="sm" />

        {/* Footer links */}
        <Center>
          <Skeleton height={16} width="70%" radius="sm" />
        </Center>
      </Stack>
    </Paper>
  );
}
