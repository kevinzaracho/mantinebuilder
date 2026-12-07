import { Box, Group, Stack } from "@mantine/core";
import { Outlet } from "react-router";
import { ColorSchemeMenu } from "@mantinebuilder/shared/components";

/**
 * Layout wrapper for admin auth pages (setup, login, forgot password, etc.)
 */
export function AdminAuthLayout() {
  return (
    <Box
      display="flex"
      w="100dvw"
      h="100dvh"
      style={{
        alignItems: "center",
        justifyContent: "center",
        background: "var(--mantine-color-dark-8, var(--mantine-color-gray-0))",
      }}
    >
      <Group pos="absolute" top="1rem" right="1rem" gap="xs">
        <ColorSchemeMenu enableHotkey />
      </Group>

      <Stack w="100%" maw={420} px="md">
        <Outlet />
      </Stack>
    </Box>
  );
}
