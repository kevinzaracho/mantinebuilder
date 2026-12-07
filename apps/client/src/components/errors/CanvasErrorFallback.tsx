import { Alert, Button, Center, Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

interface CanvasErrorFallbackProps {
  reset: () => void;
}

/**
 * Shown in place of the canvas when rendering it failed. The editor chrome (header, layers,
 * inspector) stays usable, so the user can undo or remove the component that broke.
 */
export function CanvasErrorFallback({ reset }: CanvasErrorFallbackProps) {
  const { t } = useTranslation("editor");

  return (
    <Center h="100%" p="md">
      <Alert
        color="red"
        variant="light"
        icon={<IconAlertTriangle size={18} />}
        title={t("canvasErrorTitle")}
        role="alert"
        maw={420}
      >
        <Stack gap="sm">
          <Text size="sm">{t("canvasErrorBody")}</Text>
          <Group>
            <Button size="xs" variant="default" onClick={reset}>
              {t("canvasErrorRetry")}
            </Button>
          </Group>
        </Stack>
      </Alert>
    </Center>
  );
}
