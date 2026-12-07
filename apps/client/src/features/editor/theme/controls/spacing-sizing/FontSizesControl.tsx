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

const FONT_SIZE_KEYS = ["xs", "sm", "md", "lg", "xl"] as const;
type FontSizeKey = (typeof FONT_SIZE_KEYS)[number];

function FontSizePopover({ sizeKey }: { sizeKey: FontSizeKey }) {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

  const fontSizes = themeData?.fontSizes ?? DEFAULT_THEME.fontSizes;
  const sizeValue = fontSizes[sizeKey];
  const currentValue = sizeValue ? extractNumberFromCalc(sizeValue) : 0;

  const handleApply = async () => {
    if (localValue === null) return;
    try {
      const newFontSizes = { ...fontSizes };
      newFontSizes[sizeKey] = generateCalcString(localValue);
      updateTheme({ fontSizes: newFontSizes });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateFontSizes"),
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
            {sizeKey}
          </Text>
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown>
        {sizeValue ? (
          <Stack gap="sm">
            <NumberInput
              label={t("themeEditor:controls.globalScale", { key: sizeKey })}
              description={generateCalcString(localValue ?? currentValue)}
              value={localValue ?? currentValue}
              min={0}
              max={5}
              step={0.0625}
              onChange={(val) => setLocalValue(typeof val === "number" ? val : currentValue)}
              disabled={isWorking}
            />
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        ) : (
          <Text c="red">
            {t("themeEditor:controls.notDefined", { key: `fontSizes.${sizeKey}` })}
          </Text>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export function FontSizesControl() {
  const { t } = useTranslation("editor");
  const { themeData } = useThemeEditorContext();

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("fontSizes")}
        info={<Text size="sm">{t("fontSizesInfo")}</Text>}
      />

      {!themeData?.fontSizes ? (
        <Text c="red" size="sm">
          {t("themeEditor:controls.errorLoading", { name: t("fontSizes") })}
        </Text>
      ) : (
        <ActionIcon.Group>
          {FONT_SIZE_KEYS.map((key) => (
            <FontSizePopover key={key} sizeKey={key} />
          ))}
        </ActionIcon.Group>
      )}
    </Group>
  );
}
