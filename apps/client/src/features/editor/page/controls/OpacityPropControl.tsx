/**
 * Opacity Prop Control
 *
 * A specialized control for opacity values (0-1).
 * Shows a Slider and NumberInput in a Popover.
 */

import { Box, Button, Group, NumberInput, Popover, Slider, Stack, Text } from "@mantine/core";
import { useState } from "react";

export interface OpacityPropControlProps {
  label?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: number | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

export function OpacityPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: OpacityPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number>(1);

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(value ?? 1);
    } else {
      // Popover closed without applying - clear preview
      onClearPreview?.();
    }
  };

  const handleApply = () => {
    // If value is 1 (default), set to undefined to clean up
    onChange(localValue === 1 ? undefined : localValue);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleClear = () => {
    onChange(undefined);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  // Clamp value between 0 and 1
  const handleLocalValueChange = (v: number | string) => {
    let newValue: number;
    if (typeof v === "string") {
      const parsed = parseFloat(v.replace(",", "."));
      if (!isNaN(parsed)) {
        newValue = Math.max(0, Math.min(1, parsed));
      } else {
        return;
      }
    } else {
      newValue = Math.max(0, Math.min(1, v));
    }
    setLocalValue(newValue);
    onPreview?.(newValue === 1 ? undefined : newValue);
  };

  const displayValue = value !== undefined ? value.toFixed(1) : "1";

  const popoverContent = (
    <Popover
      withArrow
      opened={popoverOpened}
      onChange={handleOpenChange}
      width={220}
      keepMounted={false}
    >
      <Popover.Target>
        <Button size="xs" variant="default" onClick={() => handleOpenChange(!popoverOpened)}>
          {displayValue}
        </Button>
      </Popover.Target>

      <Popover.Dropdown>
        <Stack gap="sm">
          <Slider
            value={localValue ?? 1}
            onChange={handleLocalValueChange}
            min={0}
            max={1}
            step={0.1}
            marks={[
              { value: 0, label: "0" },
              { value: 0.5, label: "0.5" },
              { value: 1, label: "1" },
            ]}
            mb="lg"
          />
          <NumberInput
            size="xs"
            value={localValue}
            onChange={handleLocalValueChange}
            min={0}
            max={1}
            step={0.1}
            decimalScale={2}
            allowDecimal
            decimalSeparator="."
          />
          <Group grow>
            <Button size="xs" onClick={handleApply} disabled={localValue === (value ?? 1)}>
              Apply
            </Button>
            <Button
              size="xs"
              variant="default"
              onClick={handleClear}
              disabled={value === undefined}
            >
              Clear
            </Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );

  // If no label, render just the popover button
  if (!label && !description) {
    return popoverContent;
  }

  return (
    <Group justify="space-between" wrap="nowrap">
      <Box style={{ minWidth: 0 }}>
        {label && <Text size="sm">{label}</Text>}
        {description && (
          <Text size="xs" c="dimmed" lineClamp={1}>
            {description}
          </Text>
        )}
      </Box>
      {popoverContent}
    </Group>
  );
}
