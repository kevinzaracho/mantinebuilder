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

const LINE_HEIGHT_KEYS = ["xs", "sm", "md", "lg", "xl"] as const;
type LineHeightKey = (typeof LINE_HEIGHT_KEYS)[number];

function LineHeightPopover({ heightKey }: { heightKey: LineHeightKey }) {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

  const lineHeights = themeData?.lineHeights ?? DEFAULT_THEME.lineHeights;
  const heightValue = lineHeights[heightKey];
  const currentValue = heightValue ? parseFloat(String(heightValue)) : 1.5;

  const handleApply = async () => {
    if (localValue === null) return;
    try {
      const newLineHeights = { ...lineHeights };
      newLineHeights[heightKey] = String(localValue);
      updateTheme({ lineHeights: newLineHeights });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateLineHeights"),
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
    <Popover withArrow width={200} opened={popoverOpened} onChange={handleOpenChange}>
      <Popover.Target>
        <ActionIcon
          size="md"
          variant="default"
          disabled={isWorking}
          onClick={() => setPopoverOpened((o) => !o)}
        >
          <Text size="xs" fw={600}>
            {heightKey}
          </Text>
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown>
        {heightValue ? (
          <Stack gap="sm">
            <NumberInput
              label={t("themeEditor:controls.lineHeightFor", { key: heightKey })}
              value={localValue ?? currentValue}
              min={1}
              max={3}
              step={0.1}
              onChange={(val) => setLocalValue(typeof val === "number" ? val : currentValue)}
              disabled={isWorking}
            />
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        ) : (
          <Text c="red">
            {t("themeEditor:controls.notDefined", { key: `lineHeights.${heightKey}` })}
          </Text>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export function LineHeightsControl() {
  const { t } = useTranslation("editor");
  const { themeData } = useThemeEditorContext();

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("lineHeights")}
        info={<Text size="sm">{t("lineHeightsInfo")}</Text>}
      />

      {!themeData?.lineHeights ? (
        <Text c="red" size="sm">
          {t("themeEditor:controls.errorLoading", { name: t("lineHeights") })}
        </Text>
      ) : (
        <ActionIcon.Group>
          {LINE_HEIGHT_KEYS.map((key) => (
            <LineHeightPopover key={key} heightKey={key} />
          ))}
        </ActionIcon.Group>
      )}
    </Group>
  );
}
