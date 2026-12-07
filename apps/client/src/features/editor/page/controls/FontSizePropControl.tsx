/**
 * Font Size Prop Control
 *
 * A control for font-size prop (fz).
 * Supports:
 * - Theme size values (xs, sm, md, lg, xl)
 * - Custom values (12px, 1.5rem, 2em, etc.)
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput } from "@mantine/core";
import { useState, useMemo } from "react";

export interface FontSizePropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// Theme size values
const THEME_SIZES = ["xs", "sm", "md", "lg", "xl"] as const;

// Common font sizes in rem
const COMMON_SIZES = ["0.75rem", "0.875rem", "1rem", "1.25rem", "1.5rem", "2rem"] as const;

export function FontSizePropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: FontSizePropControlProps) {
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
            {/* Theme sizes */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Theme Sizes
              </Text>
              <Group gap="xs">
                {THEME_SIZES.map((size) => (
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

            {/* Common sizes */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Common Sizes
              </Text>
              <Stack gap="xs">
                <Group gap="xs">
                  {COMMON_SIZES.slice(0, 3).map((size) => (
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
                <Group gap="xs">
                  {COMMON_SIZES.slice(3).map((size) => (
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
              </Stack>
            </Box>

            {/* Custom input */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Custom
              </Text>
              <TextInput
                size="xs"
                placeholder="e.g., 14px, 1.2rem, 1.5em"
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
