import { Box, Button, Group, Paper, Popover, Stack, Text, Slider, Switch } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";

import { useState, useMemo } from "react";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

// Corner shape keyword values
const CORNER_SHAPE_PRESETS = [
  { value: "round", labelKey: "Round", descKey: "cornerShapeRound" },
  { value: "squircle", labelKey: "Squircle", descKey: "cornerShapeSquircle" },
  { value: "bevel", labelKey: "Bevel", descKey: "cornerShapeBevel" },
  { value: "scoop", labelKey: "Scoop", descKey: "cornerShapeScoop" },
  { value: "notch", labelKey: "Notch", descKey: "cornerShapeNotch" },
] as const;

type CornerShapePreset = (typeof CORNER_SHAPE_PRESETS)[number]["value"];

interface CornerShapeState {
  preset: CornerShapePreset | "custom";
  customValue: number; // superellipse parameter
}

// Map preset to superellipse value for reference
const presetToSuperellipse: Record<CornerShapePreset, number> = {
  round: 1,
  squircle: 2,
  bevel: 0,
  scoop: -1,
  notch: -Infinity,
};

// Parse a corner shape value string into state
function parseCornerShapeValue(value: string | undefined): CornerShapeState {
  if (!value || value === "round") {
    return { preset: "round", customValue: 1 };
  }

  // Check if it's a known preset
  const preset = CORNER_SHAPE_PRESETS.find((p) => p.value === value);
  if (preset) {
    return { preset: preset.value, customValue: presetToSuperellipse[preset.value] };
  }

  // Check if it's a superellipse value
  const superMatch = value.match(/^superellipse\(([-\d.]+)\)$/);
  if (superMatch) {
    const numValue = parseFloat(superMatch[1]);
    return { preset: "custom", customValue: numValue };
  }

  return { preset: "round", customValue: 1 };
}

export function CornerShapeControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  // Get current value from theme's custom field
  const currentValue = useMemo(() => {
    const cornerShape = (themeData as Record<string, unknown>)?.cornerShape as string | undefined;
    return cornerShape ?? "round";
  }, [themeData]);

  const [popoverOpened, setPopoverOpened] = useState(false);

  // Local state for the popover - initialized lazily, synced when popover opens
  const [localState, setLocalState] = useState<CornerShapeState>({
    preset: "round",
    customValue: 1,
  });

  // Handle opening the popover - sync state with current value
  const handleOpen = () => {
    setLocalState(parseCornerShapeValue(currentValue));
    setPopoverOpened(true);
  };

  // Handle closing the popover
  const handleClose = () => {
    setPopoverOpened(false);
  };

  const handleOpenChange = (opened: boolean) => {
    if (opened) {
      handleOpen();
    } else {
      handleClose();
    }
  };

  const handlePresetChange = (value: string) => {
    if (value === "custom") {
      setLocalState({ preset: "custom", customValue: localState.customValue });
    } else {
      const preset = value as CornerShapePreset;
      setLocalState({
        preset,
        customValue: presetToSuperellipse[preset] ?? 1,
      });
    }
  };

  const handleSliderChange = (value: number) => {
    setLocalState({ preset: "custom", customValue: value });
  };

  const getOutputValue = (): string => {
    if (localState.preset === "custom") {
      return `superellipse(${localState.customValue})`;
    }
    return localState.preset;
  };

  const handleApply = async () => {
    try {
      const value = getOutputValue();
      // Update theme with custom cornerShape property
      updateTheme(
        (prev) =>
          ({
            ...prev,
            cornerShape: value,
          }) as typeof prev,
      );
      setPopoverOpened(false);
    } catch (error) {
      notifications.show({
        title: t("themeUpdateFailed"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const hasChanges = getOutputValue() !== currentValue;

  const displayLabel = useMemo(() => {
    const parsed = parseCornerShapeValue(currentValue);
    if (parsed.preset === "custom") {
      return `superellipse(${parsed.customValue})`;
    }
    return parsed.preset.charAt(0).toUpperCase() + parsed.preset.slice(1);
  }, [currentValue]);

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("cornerShape")}
        info={
          <Stack gap="xs">
            <Text size="sm">{t("cornerShapeInfo")}</Text>
            <Text size="sm" c="dimmed">
              <strong>{t("options")}:</strong>
            </Text>
            <Text size="xs" c="dimmed">
              • <strong>Round</strong>: {t("cornerShapeRound")}
            </Text>
            <Text size="xs" c="dimmed">
              • <strong>Squircle</strong>: {t("cornerShapeSquircle")}
            </Text>
            <Text size="xs" c="dimmed">
              • <strong>Bevel</strong>: {t("cornerShapeBevel")}
            </Text>
            <Text size="xs" c="dimmed">
              • <strong>Scoop</strong>: {t("cornerShapeScoop")}
            </Text>
            <Text size="xs" c="dimmed">
              • <strong>Notch</strong>: {t("cornerShapeNotch")}
            </Text>
            <Text size="xs" c="yellow.6" mt="xs">
              ⚠️ {t("cornerShapeExperimental")}
            </Text>
          </Stack>
        }
      />

      <Popover withArrow opened={popoverOpened} onChange={handleOpenChange} width={280}>
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            style={{ cursor: isWorking ? "wait" : "pointer" }}
            onClick={handleOpen}
          >
            <Text size="xs">{displayLabel}</Text>
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            {/* Preset options as Paper cards */}
            <Stack gap="xs">
              {CORNER_SHAPE_PRESETS.map((preset) => {
                const isSelected = localState.preset === preset.value;
                return (
                  <Paper
                    key={preset.value}
                    p="xs"
                    radius="sm"
                    withBorder
                    onClick={() => !isWorking && handlePresetChange(preset.value)}
                    style={{
                      cursor: isWorking ? "wait" : "pointer",
                      borderColor: isSelected ? "var(--mantine-primary-color-filled)" : undefined,
                      transition: "border-color 150ms ease",
                    }}
                  >
                    <Text size="xs" fw={500}>
                      {preset.labelKey}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {t(preset.descKey)}
                    </Text>
                  </Paper>
                );
              })}
            </Stack>

            {/* Custom superellipse slider */}
            <Box>
              <Group justify="space-between" mb="xs">
                <Text size="xs" fw={500}>
                  {t("customSuperellipse")}
                </Text>
                <Switch
                  size="xs"
                  checked={localState.preset === "custom"}
                  onChange={(e) => {
                    if (e.currentTarget.checked) {
                      setLocalState({ preset: "custom", customValue: localState.customValue });
                    } else {
                      setLocalState({ preset: "round", customValue: 1 });
                    }
                  }}
                />
              </Group>

              {localState.preset === "custom" && (
                <Stack gap="xs">
                  <Slider
                    value={localState.customValue}
                    onChange={handleSliderChange}
                    min={-5}
                    max={5}
                    step={0.1}
                    marks={[
                      { value: -5, label: "-5" },
                      { value: 0, label: "0" },
                      { value: 5, label: "5" },
                    ]}
                    disabled={isWorking}
                  />
                  <Group justify="center">
                    <Text size="xs" c="dimmed">
                      superellipse({localState.customValue.toFixed(1)})
                    </Text>
                  </Group>
                </Stack>
              )}
            </Box>

            <Button size="xs" onClick={handleApply} disabled={isWorking || !hasChanges}>
              {t("saveChanges")}
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
