import {
  ActionIcon,
  Button,
  DEFAULT_THEME,
  Group,
  NumberInput,
  Popover,
  Stack,
  Text,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";
import { extractNumberFromCalc, generateCalcString } from "@lib/utils";

const SPACING_KEYS = ["xs", "sm", "md", "lg", "xl"] as const;
type SpacingKey = (typeof SPACING_KEYS)[number];

function SpacingPopover({ spacingKey }: { spacingKey: SpacingKey }) {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

  const spacing = themeData?.spacing ?? DEFAULT_THEME.spacing;
  const spacingValue = spacing[spacingKey];
  const currentValue = spacingValue ? extractNumberFromCalc(spacingValue) : 0;

  const handleApply = async () => {
    if (localValue === null) return;
    try {
      const newSpacing = { ...spacing };
      newSpacing[spacingKey] = generateCalcString(localValue);
      updateTheme({ spacing: newSpacing });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateSpacing"),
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

  return (
    <Popover withArrow width={250} opened={popoverOpened} onChange={handleOpenChange}>
      <Popover.Target>
        <ActionIcon
          size="md"
          variant="default"
          disabled={isWorking}
          onClick={() => setPopoverOpened((o) => !o)}
        >
          <Text size="xs" fw={600}>
            {spacingKey}
          </Text>
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown>
        {spacingValue ? (
          <Stack gap="sm">
            <NumberInput
              label={t("themeEditor:controls.globalScale", { key: spacingKey })}
              description={generateCalcString(localValue ?? currentValue)}
              value={localValue ?? currentValue}
              min={0}
              max={5}
              step={0.125}
              onChange={(val) => setLocalValue(typeof val === "number" ? val : currentValue)}
              disabled={isWorking}
            />
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        ) : (
          <Text c="red">
            {t("themeEditor:controls.notDefined", { key: `spacing.${spacingKey}` })}
          </Text>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export function SpacingControl() {
  const { t } = useTranslation("editor");
  const { themeData } = useThemeEditorContext();

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup label={t("spacing")} info={<Text size="sm">{t("spacingInfo")}</Text>} />

      {!themeData?.spacing ? (
        <Text c="red" size="sm">
          {t("themeEditor:controls.errorLoading", { name: t("spacing") })}
        </Text>
      ) : (
        <ActionIcon.Group>
          {SPACING_KEYS.map((key) => (
            <SpacingPopover key={key} spacingKey={key} />
          ))}
        </ActionIcon.Group>
      )}
    </Group>
  );
}
