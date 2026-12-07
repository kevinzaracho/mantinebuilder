/**
 * Number Prop Control
 *
 * A number input for numeric props like order, lineClamp, etc.
 * Uses a Button with Popover pattern for compact display.
 */

import { Box, Button, Group, NumberInput, Popover, Stack, Text } from "@mantine/core";
import { useState } from "react";
import { focusOnMount } from "@mantinebuilder/shared/utils";

export interface NumberPropControlProps {
  label?: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  description?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}

export function NumberPropControl({
  label,
  value,
  onChange,
  description,
  min,
  max,
  step = 1,
}: NumberPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<number | string>("");

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(value ?? "");
    }
  };

  const handleApply = () => {
    onChange(localValue === "" ? undefined : (localValue as number));
    setPopoverOpened(false);
  };

  const handleClear = () => {
    setLocalValue("");
    onChange(undefined);
    setPopoverOpened(false);
  };

  const displayValue = value !== undefined ? String(value) : "–";

  const popoverContent = (
    <Popover withArrow opened={popoverOpened} onChange={handleOpenChange} keepMounted={false}>
      <Popover.Target>
        <Button size="xs" variant="default" onClick={() => handleOpenChange(!popoverOpened)}>
          {displayValue}
        </Button>
      </Popover.Target>

      <Popover.Dropdown>
        <Stack gap="sm">
          <NumberInput
            size="xs"
            value={localValue}
            onChange={setLocalValue}
            min={min}
            max={max}
            step={step}
            allowDecimal={false}
            ref={focusOnMount}
          />
          <Group grow>
            <Button size="xs" onClick={handleApply} disabled={localValue === (value ?? "")}>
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
