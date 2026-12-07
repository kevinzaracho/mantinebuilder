import {
  Box,
  Button,
  Group,
  MantineRadius,
  Popover,
  SegmentedControl,
  Stack,
  Text,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";

import { useState } from "react";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

const RADIUS_OPTIONS = ["xs", "sm", "md", "lg", "xl"] as MantineRadius[];

// Map radius to approximate pixel values for preview
const radiusPreviewMap: Record<string, string> = {
  xs: "2px",
  sm: "4px",
  md: "8px",
  lg: "16px",
  xl: "32px",
};

export function DefaultRadiusControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const currentValue = String(themeData?.defaultRadius ?? "md") as MantineRadius;

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<MantineRadius | null>(null);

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
        defaultRadius: localValue,
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateDefaultRadius"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const hasChanges = localValue && localValue !== currentValue;

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("defaultRadius")}
        info={<Text size="sm">{t("defaultRadiusInfo")}</Text>}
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
              <Box
                style={{
                  width: "1rem",
                  height: "1rem",
                  backgroundColor: "var(--mantine-color-dimmed)",
                  borderRadius: radiusPreviewMap[currentValue] ?? "4px",
                }}
              />
              <Text size="xs">{currentValue}</Text>
            </Group>
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            <SegmentedControl
              size="xs"
              value={String(displayValue)}
              onChange={(v) => setLocalValue(v as MantineRadius)}
              data={RADIUS_OPTIONS as string[]}
              disabled={isWorking}
            />
            <Group gap="xs" justify="center">
              {RADIUS_OPTIONS.map((r) => (
                <Box
                  key={r}
                  style={{
                    width: "1.5rem",
                    height: "1.5rem",
                    backgroundColor:
                      displayValue === r
                        ? "var(--mantine-primary-color-filled)"
                        : "var(--mantine-color-dimmed)",
                    borderRadius: radiusPreviewMap[r],
                    transition: "all 150ms ease",
                  }}
                />
              ))}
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
