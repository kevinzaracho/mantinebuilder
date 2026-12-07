/**
 * Size Prop Control
 *
 * A control for size/radius props (xs, sm, md, lg, xl).
 * Includes preset theme values and custom input.
 * Uses a Button with Popover pattern for compact display.
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput } from "@mantine/core";
import { useState, useMemo } from "react";

export interface SizePropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  options?: string[];
  allowClear?: boolean;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

const DEFAULT_SIZE_OPTIONS = ["xs", "sm", "md", "lg", "xl"];

export function SizePropControl({
  label,
  value,
  onChange,
  description,
  options = DEFAULT_SIZE_OPTIONS,
  allowClear = true,
  onPreview,
  onClearPreview,
}: SizePropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<string>("");
  const [customInput, setCustomInput] = useState<string>("");

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      const strValue = value ?? "";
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

  const hasChanges = useMemo(() => {
    return localValue !== (value ?? "");
  }, [localValue, value]);

  const isSelected = (val: string) => localValue === val;

  const displayValue = value ?? "–";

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
        <Stack gap="sm" w={260}>
          {/* Theme sizes */}
          <Box>
            <Text size="xs" c="dimmed" mb="xs">
              Theme Sizes
            </Text>
            <Group gap="xs" grow>
              {options.map((size) => (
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
            {allowClear && (
              <Button variant="subtle" color="red" size="xs" onClick={handleClear}>
                Clear
              </Button>
            )}
            <Button
              size="xs"
              onClick={handleApply}
              disabled={!hasChanges}
              ml={allowClear ? undefined : "auto"}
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
