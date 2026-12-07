import { Button, Group, Popover, SegmentedControl, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

type TextWrapValue = "wrap" | "nowrap" | "balance" | "pretty" | "stable";

export function HeadingsTextWrapControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const TEXT_WRAP_OPTIONS = [
    { value: "wrap", label: t("wrap") },
    { value: "nowrap", label: t("noWrap") },
    { value: "balance", label: t("balance") },
    { value: "pretty", label: t("pretty") },
  ];

  const currentValue = themeData?.headings?.textWrap ?? "wrap";

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<TextWrapValue | null>(null);

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(currentValue as TextWrapValue);
    } else {
      setLocalValue(null);
    }
  };

  const displayValue = localValue ?? currentValue;

  const handleApply = async () => {
    if (!localValue) return;
    try {
      updateTheme({
        headings: {
          ...themeData?.headings,
          textWrap: localValue,
        },
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateHeadingsTextWrap"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const hasChanges = localValue && localValue !== currentValue;

  // Get display label
  const getDisplayLabel = (value: string) => {
    return TEXT_WRAP_OPTIONS.find((opt) => opt.value === value)?.label ?? value;
  };

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("headingsTextWrap")}
        info={<Text size="sm">{t("headingsTextWrapInfoFull")}</Text>}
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
              onChange={(v) => setLocalValue(v as TextWrapValue)}
              data={TEXT_WRAP_OPTIONS}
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
