/**
 * Position Prop Control
 *
 * A control for CSS position offset props (top, left, right, bottom, inset).
 * Supports:
 * - Common values (0, auto)
 * - Theme spacing values (xs, sm, md, lg, xl)
 * - Percentage values (25%, 50%, 100%)
 * - Negative values (-xs, -sm, -md, -lg, -xl)
 * - Custom values (10px, 2rem, 50vh, etc.)
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput } from "@mantine/core";
import { useState, useMemo } from "react";

export interface PositionPropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// Common position values
const COMMON_VALUES = ["0", "auto"] as const;

// Theme spacing values (positive)
const THEME_SPACING = ["xs", "sm", "md", "lg", "xl"] as const;

// Negative theme spacing values
const NEGATIVE_SPACING = ["-xs", "-sm", "-md", "-lg", "-xl"] as const;

// Common percentage values
const PERCENTAGES = ["25%", "50%", "100%"] as const;

export function PositionPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: PositionPropControlProps) {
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

  const hasChanges = useMemo(() => {
    const currentValue = value !== undefined ? String(value) : "";
    return localValue !== currentValue;
  }, [value, localValue]);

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
            {/* Common values */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Common
              </Text>
              <Group gap="xs">
                {COMMON_VALUES.map((val) => (
                  <Button
                    key={val}
                    size="xs"
                    variant={isSelected(val) ? "filled" : "default"}
                    onClick={() => handlePresetClick(val)}
                  >
                    {val}
                  </Button>
                ))}
              </Group>
            </Box>

            {/* Theme spacing values */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Theme Spacing
              </Text>
              <Group gap="xs">
                {THEME_SPACING.map((size) => (
                  <Button
                    key={size}
                    size="xs"
                    variant={isSelected(size) ? "filled" : "default"}
                    onClick={() => handlePresetClick(size)}
                  >
                    {size}
                  </Button>
                ))}
              </Group>
            </Box>

            {/* Negative spacing */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Negative
              </Text>
              <Group gap="xs">
                {NEGATIVE_SPACING.map((size) => (
                  <Button
                    key={size}
                    size="xs"
                    variant={isSelected(size) ? "filled" : "default"}
                    onClick={() => handlePresetClick(size)}
                  >
                    {size}
                  </Button>
                ))}
              </Group>
            </Box>

            {/* Percentages */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Percentages
              </Text>
              <Group gap="xs">
                {PERCENTAGES.map((pct) => (
                  <Button
                    key={pct}
                    size="xs"
                    variant={isSelected(pct) ? "filled" : "default"}
                    onClick={() => handlePresetClick(pct)}
                  >
                    {pct}
                  </Button>
                ))}
              </Group>
            </Box>

            {/* Custom input */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Custom
              </Text>
              <TextInput
                size="xs"
                placeholder="e.g., 10px, 2rem, 50%"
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
