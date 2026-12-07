import { Center, Stack, Text, Paper, Button } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";

const APP_URL = import.meta.env.VITE_APP_URL ?? "https://example.com";

export function NotFoundPage() {
  return (
    <Center h="100vh">
      <Paper p="xl" withBorder>
        <Stack align="center" gap="md">
          <Text size="xl" fw={700} style={{ fontSize: "4rem", lineHeight: 1 }}>
            404
          </Text>
          <Text fw={500} size="lg">
            Preview Not Found
          </Text>
          <Text c="dimmed" size="sm" ta="center" maw={280}>
            This preview doesn't exist or the link has expired. You can generate a new one from the
            app.
          </Text>
          <Button
            component="a"
            href={APP_URL}
            leftSection={<IconExternalLink size={16} />}
            variant="light"
            mt="md"
          >
            Open Mantine Builder
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}
