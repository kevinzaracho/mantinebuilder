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

const RADIUS_KEYS = ["xs", "sm", "md", "lg", "xl"] as const;
type RadiusKey = (typeof RADIUS_KEYS)[number];

function RadiusPopover({ radiusKey }: { radiusKey: RadiusKey }) {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

  const radius = themeData?.radius ?? DEFAULT_THEME.radius;
  const radiusValue = radius[radiusKey];
  const currentValue = radiusValue ? extractNumberFromCalc(radiusValue) : 0;

  const handleApply = async () => {
    if (localValue === null) return;
    try {
      const newRadius = { ...radius };
      newRadius[radiusKey] = generateCalcString(localValue);
      updateTheme({ radius: newRadius });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateRadius"),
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
            {radiusKey}
          </Text>
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown>
        {radiusValue ? (
          <Stack gap="sm">
            <NumberInput
              label={t("themeEditor:controls.globalScale", { key: radiusKey })}
              description={generateCalcString(localValue ?? currentValue)}
              value={localValue ?? currentValue}
              min={0}
              max={5}
              step={0.05}
              onChange={(val) => setLocalValue(typeof val === "number" ? val : currentValue)}
              disabled={isWorking}
            />
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        ) : (
          <Text c="red">
            {t("themeEditor:controls.notDefined", { key: `radius.${radiusKey}` })}
          </Text>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export function RadiusControl() {
  const { t } = useTranslation("editor");
  const { themeData } = useThemeEditorContext();

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup label={t("radius")} info={<Text size="sm">{t("radiusInfo")}</Text>} />

      {!themeData?.radius ? (
        <Text c="red" size="sm">
          {t("themeEditor:controls.errorLoading", { name: t("radius") })}
        </Text>
      ) : (
        <ActionIcon.Group>
          {RADIUS_KEYS.map((key) => (
            <RadiusPopover key={key} radiusKey={key} />
          ))}
        </ActionIcon.Group>
      )}
    </Group>
  );
}
