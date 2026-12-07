/**
 * Number Select Prop Control
 *
 * A dropdown select for props that expect numeric values.
 * Uses a Button with Popover pattern for compact display (consistent with all other controls).
 * Used for Title order (1-6), etc.
 */

import { Box, Button, Group, Popover, SegmentedControl, Stack, Text } from "@mantine/core";
import { useState, useMemo } from "react";

interface NumberSelectPropControlProps {
  label?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  description?: string;
  options: { value: number; label: string }[];
  placeholder?: string;
  clearable?: boolean;
}

export function NumberSelectPropControl({
  label,
  value,
  onChange,
  description,
  options,
  clearable = true,
}: NumberSelectPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<string>("");

  // Convert number options to string for SegmentedControl
  const segmentedData = options.map((opt) => ({
    value: String(opt.value),
    label: opt.label,
  }));

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(value !== undefined ? String(value) : "");
    }
  };

  const handleApply = () => {
    if (localValue === "" || localValue === undefined) {
      onChange(undefined);
    } else {
      onChange(Number(localValue));
    }
    setPopoverOpened(false);
  };

  const handleClear = () => {
    setLocalValue("");
    onChange(undefined);
    setPopoverOpened(false);
  };

  const hasChanges = useMemo(() => {
    const currentStored = value !== undefined ? String(value) : "";
    return localValue !== currentStored;
  }, [localValue, value]);

  // Find the label for the current value
  const displayValue =
    value !== undefined ? (options.find((o) => o.value === value)?.label ?? String(value)) : "–";

  const popoverContent = (
    <Popover
      withArrow
      opened={popoverOpened}
      onChange={handleOpenChange}
      position="left"
      keepMounted={false}
    >
      <Popover.Target>
        <Button size="xs" variant="default" onClick={() => handleOpenChange(!popoverOpened)}>
          {displayValue}
        </Button>
      </Popover.Target>

      <Popover.Dropdown>
        <Stack gap="sm">
          <SegmentedControl
            size="xs"
            value={localValue}
            onChange={setLocalValue}
            data={segmentedData}
            fullWidth
          />
          <Group justify="space-between">
            {clearable && (
              <Button variant="subtle" color="red" size="xs" onClick={handleClear}>
                Clear
              </Button>
            )}
            <Button
              size="xs"
              onClick={handleApply}
              disabled={!hasChanges}
              ml={clearable ? undefined : "auto"}
            >
              Apply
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
