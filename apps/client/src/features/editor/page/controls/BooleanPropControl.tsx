/**
 * Boolean Prop Control
 *
 * A boolean toggle for boolean props.
 * Uses a Button with Popover pattern for compact display (consistent with all other controls).
 */

import { Box, Button, Group, Popover, SegmentedControl, Stack, Text } from "@mantine/core";
import { useState, useMemo } from "react";

export interface BooleanPropControlProps {
  label?: string;
  value: boolean | undefined;
  onChange: (value: boolean | undefined) => void;
  description?: string;
}

export function BooleanPropControl({
  label,
  value,
  onChange,
  description,
}: BooleanPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<string>("");

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(value === true ? "true" : value === false ? "false" : "");
    }
  };

  const handleApply = () => {
    if (localValue === "true") {
      onChange(true);
    } else if (localValue === "false") {
      onChange(false);
    } else {
      onChange(undefined);
    }
    setPopoverOpened(false);
  };

  const handleClear = () => {
    setLocalValue("");
    onChange(undefined);
    setPopoverOpened(false);
  };

  const hasChanges = useMemo(() => {
    const currentStored = value === true ? "true" : value === false ? "false" : "";
    return localValue !== currentStored;
  }, [localValue, value]);

  const displayValue = value === true ? "true" : value === false ? "false" : "–";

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
            data={[
              { value: "true", label: "True" },
              { value: "false", label: "False" },
            ]}
            fullWidth
          />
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
