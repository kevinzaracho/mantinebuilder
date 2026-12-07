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
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

const BREAKPOINT_KEYS = ["xs", "sm", "md", "lg", "xl"] as const;
type BreakpointKey = (typeof BREAKPOINT_KEYS)[number];

function parseBreakpointValue(value: string | number): number {
  if (typeof value === "number") return value;
  const match = value.match(/([0-9.]+)em/i);
  if (match) return parseFloat(match[1]);
  return 0;
}

function BreakpointPopover({ breakpointKey }: { breakpointKey: BreakpointKey }) {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const breakpoints = themeData?.breakpoints ?? DEFAULT_THEME.breakpoints;
  const breakpointValue = breakpoints[breakpointKey];
  const currentValue = parseBreakpointValue(breakpointValue);

  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | null>(null);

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
    if (localValue === null) return;
    try {
      const newBreakpoints = { ...breakpoints };
      newBreakpoints[breakpointKey] = `${localValue}em`;

      updateTheme({ breakpoints: newBreakpoints });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateBreakpoint"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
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
            {breakpointKey}
          </Text>
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown>
        {breakpointValue ? (
          <Stack gap="sm">
            <NumberInput
              label={t("breakpointLabel", { key: breakpointKey })}
              value={displayValue}
              min={0}
              max={200}
              step={1}
              onChange={(v) => setLocalValue(typeof v === "string" ? parseFloat(v) || 0 : v)}
              disabled={isWorking}
            />
            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("apply")}
            </Button>
          </Stack>
        ) : (
          <Text c="red">{t("errorBreakpointNotDefined", { key: breakpointKey })}</Text>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export function BreakpointsControl() {
  const { t } = useTranslation("editor");
  const { themeData } = useThemeEditorContext();

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("breakpoints")}
        info={<Text size="sm">{t("breakpointsInfoFull")}</Text>}
      />

      {!themeData?.breakpoints ? (
        <Text c="red" size="sm">
          {t("errorLoadingBreakpoints")}
        </Text>
      ) : (
        <ActionIcon.Group>
          {BREAKPOINT_KEYS.map((key) => (
            <BreakpointPopover key={key} breakpointKey={key} />
          ))}
        </ActionIcon.Group>
      )}
    </Group>
  );
}
