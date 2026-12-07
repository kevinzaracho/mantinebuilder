import { Button, Group, Popover, Progress, Slider, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

export function LuminanceThresholdControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

  const currentValue = themeData?.luminanceThreshold ?? 0.3;

  const handleApply = async () => {
    if (localValue === null) return;
    try {
      updateTheme({ luminanceThreshold: localValue });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateLuminanceThreshold"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(currentValue);
    } else {
      setLocalValue(null);
    }
  };

  const hasChanges = localValue !== null && localValue !== currentValue;
  const displayValue = localValue ?? currentValue;

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("luminanceThreshold")}
        info={<Text size="sm">{t("luminanceThresholdInfo")}</Text>}
      />

      <Popover withArrow width={280} opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <Button
            size="xs"
            variant="default"
            onClick={() => setPopoverOpened((o) => !o)}
            disabled={isWorking}
          >
            <Progress value={currentValue * 100} size="md" w={16 * 3} />
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="md">
            <Text size="sm" fw={500}>
              {t("luminanceThreshold")}: {displayValue.toFixed(1)}
            </Text>
            <Slider
              mb="lg"
              min={0}
              max={1}
              step={0.1}
              value={displayValue}
              onChange={setLocalValue}
              disabled={isWorking}
              marks={[
                { value: 0, label: "0" },
                { value: 0.3, label: "0.3" },
                { value: 0.5, label: "0.5" },
                { value: 0.7, label: "0.7" },
                { value: 1, label: "1" },
              ]}
            />
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
