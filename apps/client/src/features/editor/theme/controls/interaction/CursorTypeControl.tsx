import { Box, Button, Group, Popover, SegmentedControl, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconHandFinger, IconPointer } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

type CursorTypeValue = "default" | "pointer";

export function CursorTypeControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const CURSOR_TYPE_OPTIONS = [
    { value: "default", label: t("cursorDefault") },
    { value: "pointer", label: t("cursorPointer") },
  ];

  const currentValue = (themeData?.cursorType ?? "default") as CursorTypeValue;

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<CursorTypeValue | null>(null);

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(currentValue);
    } else {
      setLocalValue(null);
    }
  };

  const displayValue = localValue ?? currentValue;

  const handleApply = async () => {
    if (!localValue) return;
    try {
      updateTheme({
        cursorType: localValue,
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateCursorType"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const hasChanges = localValue && localValue !== currentValue;

  // Get display label
  const getDisplayLabel = (value: string) => {
    return CURSOR_TYPE_OPTIONS.find((opt) => opt.value === value)?.label ?? value;
  };

  // Get cursor icon
  const getCursorIcon = (value: string) => {
    return value === "pointer" ? (
      <IconHandFinger size="0.875rem" />
    ) : (
      <IconPointer size="0.875rem" />
    );
  };

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("cursorType")}
        info={<Text size="sm">{t("cursorTypeInfoFull")}</Text>}
      />

      <Popover withArrow opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            style={{ cursor: isWorking ? "wait" : "pointer" }}
            onClick={() => setPopoverOpened((o) => !o)}
          >
            <Group gap="xs">
              {getCursorIcon(currentValue)}
              <Text size="xs">{getDisplayLabel(currentValue)}</Text>
            </Group>
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            <SegmentedControl
              size="xs"
              value={displayValue}
              onChange={(v) => setLocalValue(v as CursorTypeValue)}
              data={CURSOR_TYPE_OPTIONS}
              disabled={isWorking}
            />
            <Group justify="center" gap="lg">
              <Stack gap={4} align="center">
                <Box
                  style={{
                    width: "2.5rem",
                    height: "2.5rem",
                    borderRadius: "var(--mantine-radius-sm)",
                    backgroundColor:
                      displayValue === "default"
                        ? "var(--mantine-primary-color-filled)"
                        : "var(--mantine-color-default-hover)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "default",
                    transition: "all 150ms ease",
                  }}
                >
                  <IconPointer
                    size="1.25rem"
                    style={{ color: displayValue === "default" ? "white" : undefined }}
                  />
                </Box>
                <Text size="xs" c="dimmed">
                  {t("cursorDefault")}
                </Text>
              </Stack>
              <Stack gap={4} align="center">
                <Box
                  style={{
                    width: "2.5rem",
                    height: "2.5rem",
                    borderRadius: "var(--mantine-radius-sm)",
                    backgroundColor:
                      displayValue === "pointer"
                        ? "var(--mantine-primary-color-filled)"
                        : "var(--mantine-color-default-hover)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "all 150ms ease",
                  }}
                >
                  <IconHandFinger
                    size="1.25rem"
                    style={{ color: displayValue === "pointer" ? "white" : undefined }}
                  />
                </Box>
                <Text size="xs" c="dimmed">
                  {t("cursorPointer")}
                </Text>
              </Stack>
            </Group>
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
