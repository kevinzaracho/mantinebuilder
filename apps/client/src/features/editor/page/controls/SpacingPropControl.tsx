/**
 * Spacing Prop Control
 *
 * A control for spacing props (p, m, gap, etc.) using theme spacing values.
 * Supports: xs, sm, md, lg, xl, negative values (-xs, -md, etc.), auto, 0, and custom values
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput } from "@mantine/core";
import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentThemeData } from "@providers/mantine/theme-context";

export interface SpacingPropControlProps {
  label?: string;
  value: string | number | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// Theme spacing values
const THEME_SPACING = ["xs", "sm", "md", "lg", "xl"] as const;

export function SpacingPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: SpacingPropControlProps) {
  const { t } = useTranslation("editor");
  // The scale of the project theme, the one the canvas renders with.
  const projectTheme = useCurrentThemeData();
  const themeScale = projectTheme?.spacing as Record<string, unknown> | undefined;
  const scaleValue = (size: string): string | undefined => {
    const value = themeScale?.[size];
    return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
  };
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<string>("");
  const [customInput, setCustomInput] = useState<string>("");

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      const strValue = value !== undefined ? String(value) : "";
      setLocalValue(strValue);
      setCustomInput(strValue);
    } else {
      // Popover closed without applying - clear preview
      onClearPreview?.();
    }
  };

  const handleApply = () => {
    onChange(localValue || undefined);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleClear = () => {
    setLocalValue("");
    setCustomInput("");
    onChange(undefined);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handlePresetClick = (preset: string) => {
    setLocalValue(preset);
    setCustomInput(preset);
    onPreview?.(preset);
  };

  const handleCustomChange = (val: string) => {
    setCustomInput(val);
    setLocalValue(val);
    onPreview?.(val || undefined);
  };

  const displayValue = value !== undefined ? String(value) : "–";

  // Check if there are changes
  const hasChanges = useMemo(() => {
    const currentValue = value !== undefined ? String(value) : "";
    return localValue !== currentValue;
  }, [value, localValue]);

  // Check which value is selected
  const isSelected = (val: string) => localValue === val;

  return (
    <Group justify="space-between" wrap="nowrap" gap="md">
      {(label || description) && (
        <Box style={{ minWidth: 0, flex: 1 }}>
          {label && <Text size="sm">{label}</Text>}
          {description && (
            <Text size="xs" c="dimmed" lineClamp={1}>
              {description}
            </Text>
          )}
        </Box>
      )}

      <Popover
        withArrow
        opened={popoverOpened}
        onChange={handleOpenChange}
        position="left"
        keepMounted={false}
      >
        <Popover.Target>
          <Button variant="default" size="xs" onClick={() => handleOpenChange(!popoverOpened)}>
            <Text size="xs">{displayValue}</Text>
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            {/* Theme spacing values */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                {t("controls.themeSpacing")}
              </Text>
              <Group gap="xs" grow>
                {THEME_SPACING.map((size) => (
                  <Button
                    key={size}
                    size="xs"
                    variant={isSelected(size) ? "filled" : "default"}
                    onClick={() => handlePresetClick(size)}
                    title={scaleValue(size)}
                    aria-label={scaleValue(size) ? `${size} (${scaleValue(size)})` : size}
                  >
                    {size}
                  </Button>
                ))}
              </Group>
            </Box>

            {/* Negative values */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Negative
              </Text>
              <Group gap="xs">
                {THEME_SPACING.map((size) => (
                  <Button
                    key={`-${size}`}
                    size="xs"
                    variant={isSelected(`-${size}`) ? "filled" : "default"}
                    onClick={() => handlePresetClick(`-${size}`)}
                  >
                    -{size}
                  </Button>
                ))}
              </Group>
            </Box>

            {/* Special values */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Special
              </Text>
              <Group gap="xs">
                <Button
                  size="xs"
                  variant={isSelected("0") ? "filled" : "default"}
                  onClick={() => handlePresetClick("0")}
                >
                  0
                </Button>
                <Button
                  size="xs"
                  variant={isSelected("auto") ? "filled" : "default"}
                  onClick={() => handlePresetClick("auto")}
                >
                  auto
                </Button>
              </Group>
            </Box>

            {/* Custom input */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Custom Value
              </Text>
              <TextInput
                size="xs"
                placeholder="e.g. 10px, 2rem, 50%"
                value={customInput}
                onChange={(e) => handleCustomChange(e.currentTarget.value)}
              />
            </Box>

            {/* Action buttons */}
            <Group justify="space-between">
              <Button variant="subtle" color="red" size="xs" onClick={handleClear}>
                Clear
              </Button>
              <Button size="xs" onClick={handleApply} disabled={!hasChanges}>
                Apply
              </Button>
            </Group>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
