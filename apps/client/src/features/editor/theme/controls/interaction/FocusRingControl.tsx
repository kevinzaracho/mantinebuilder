import { Button, Group, Popover, SegmentedControl, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

type FocusRingValue = "auto" | "always" | "never";

export function FocusRingControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const FOCUS_RING_OPTIONS = [
    { value: "auto", label: t("auto") },
    { value: "always", label: t("always") },
    { value: "never", label: t("never") },
  ];

  const currentValue = (themeData?.focusRing ?? "auto") as FocusRingValue;

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<FocusRingValue | null>(null);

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
        focusRing: localValue,
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateFocusRing"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const hasChanges = localValue && localValue !== currentValue;

  // Get display label
  const getDisplayLabel = (value: string) => {
    return FOCUS_RING_OPTIONS.find((opt) => opt.value === value)?.label ?? value;
  };

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("focusRing")}
        info={<Text size="sm">{t("focusRingInfoFull")}</Text>}
      />

      <Popover withArrow opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            style={{ cursor: isWorking ? "wait" : "pointer" }}
            onClick={() => setPopoverOpened((o) => !o)}
          >
            {getDisplayLabel(currentValue)}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            <SegmentedControl
              size="xs"
              value={displayValue}
              onChange={(v) => setLocalValue(v as FocusRingValue)}
              data={FOCUS_RING_OPTIONS}
              disabled={isWorking}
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
