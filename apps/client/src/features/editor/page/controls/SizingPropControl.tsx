/**
 * Sizing Prop Control
 *
 * A control for CSS sizing props (width, height, min-width, max-width, etc.).
 * Supports:
 * - Theme spacing values (xs, sm, md, lg, xl)
 * - CSS keywords (auto, fit-content, max-content, min-content)
 * - Percentage values (25%, 50%, 75%, 100%)
 * - Custom values (10px, 2rem, 50vh, etc.)
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput } from "@mantine/core";
import { useState, useMemo } from "react";

export interface SizingPropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// Theme spacing values
const THEME_SPACING = ["xs", "sm", "md", "lg", "xl"] as const;

// CSS sizing keywords
const CSS_KEYWORDS = ["auto", "fit-content", "max-content", "min-content"] as const;

// Common percentage values
const PERCENTAGES = ["25%", "50%", "75%", "100%"] as const;

export function SizingPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: SizingPropControlProps) {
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

            {/* CSS Keywords */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                CSS Keywords
              </Text>
              <Stack gap="xs">
                <Group gap="xs" grow>
                  {CSS_KEYWORDS.slice(0, 2).map((keyword) => (
                    <Button
                      key={keyword}
                      size="xs"
                      variant={isSelected(keyword) ? "filled" : "default"}
                      onClick={() => handlePresetClick(keyword)}
                    >
                      {keyword}
                    </Button>
                  ))}
                </Group>
                <Group gap="xs" grow>
                  {CSS_KEYWORDS.slice(2).map((keyword) => (
                    <Button
                      key={keyword}
                      size="xs"
                      variant={isSelected(keyword) ? "filled" : "default"}
                      onClick={() => handlePresetClick(keyword)}
                    >
                      {keyword}
                    </Button>
                  ))}
                </Group>
              </Stack>
            </Box>

            {/* Percentages */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Percentages
              </Text>
              <Group gap="xs" grow>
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
                Custom Value
              </Text>
              <TextInput
                size="xs"
                placeholder="e.g. 200px, 10rem, 50vh"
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
