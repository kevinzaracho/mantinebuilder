import { Button, Group, NumberInput, Popover, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

export function HeadingsFontWeightControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

  const currentValue = themeData?.headings?.fontWeight ?? 700;
  const numericValue = typeof currentValue === "string" ? parseInt(currentValue, 10) : currentValue;

  const handleApply = async () => {
    if (localValue === null) return;
    try {
      updateTheme({
        headings: {
          ...themeData?.headings,
          fontWeight: localValue,
        },
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateHeadingsWeight"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(numericValue);
    } else {
      setLocalValue(null);
    }
  };

  const hasChanges = localValue !== null && localValue !== numericValue;

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("headingsWeight")}
        info={<Text size="sm">{t("headingsWeightInfoFull")}</Text>}
      />

      <Popover withArrow width={200} opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <Button
            size="xs"
            variant="default"
            onClick={() => setPopoverOpened((o) => !o)}
            disabled={isWorking}
          >
            {numericValue}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            <NumberInput
              label={t("fontWeight")}
              value={localValue ?? numericValue}
              onChange={(val) => setLocalValue(typeof val === "number" ? val : numericValue)}
              min={100}
              max={900}
              step={100}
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
