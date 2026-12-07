/**
 * Icon Size Prop Control
 *
 * A selector for icon sizes with preset options and custom input.
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput } from "@mantine/core";
import { useState } from "react";

interface IconSizePropControlProps {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  options?: { value: string; label: string }[];
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

const defaultOptions = [
  { value: "0.8rem", label: "0.8rem" },
  { value: "1rem", label: "1rem" },
  { value: "1.25rem", label: "1.25rem" },
  { value: "1.5rem", label: "1.5rem" },
];

export function IconSizePropControl({
  label,
  value,
  onChange,
  description,
  options = defaultOptions,
  onPreview,
  onClearPreview,
}: IconSizePropControlProps) {
  const [opened, setOpened] = useState(false);
  const [customValue, setCustomValue] = useState("");
  const [localValue, setLocalValue] = useState<string | undefined>(undefined);

  const currentValue = localValue ?? value ?? "1rem";

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      setLocalValue(value);
      setCustomValue("");
    } else {
      onClearPreview?.();
    }
    setOpened(isOpen);
  };

  const handleSelectPreset = (size: string) => {
    setLocalValue(size);
    onPreview?.(size);
  };

  const handleApplyCustom = () => {
    if (customValue.trim()) {
      onChange(customValue.trim());
      onClearPreview?.();
      setOpened(false);
      setCustomValue("");
    }
  };

  const handleApply = () => {
    if (localValue) {
      onChange(localValue);
    }
    onClearPreview?.();
    setOpened(false);
  };

  const handleClear = () => {
    onChange(undefined);
    onClearPreview?.();
    setOpened(false);
    setCustomValue("");
  };

  return (
    <Group justify="space-between">
      <Box>
        <Text size="sm">{label}</Text>
        {description && (
          <Text size="xs" c="dimmed">
            {description}
          </Text>
        )}
      </Box>

      <Popover
        opened={opened}
        onChange={handleOpenChange}
        width={220}
        position="bottom-end"
        shadow="md"
      >
        <Popover.Target>
          <Button variant="default" size="xs" onClick={() => setOpened((o) => !o)}>
            {currentValue}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="xs">
            <Text size="xs" fw={500} c="dimmed">
              Presets
            </Text>
            <Group gap="xs">
              {options.map((opt) => (
                <Button
                  key={opt.value}
                  variant={currentValue === opt.value ? "filled" : "default"}
                  size="xs"
                  onClick={() => handleSelectPreset(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </Group>

            <Text size="xs" fw={500} c="dimmed" mt="xs">
              Custom
            </Text>
            <Group gap="xs">
              <TextInput
                size="xs"
                placeholder="e.g., 2rem, 24px"
                value={customValue}
                onChange={(e) => {
                  const val = e.currentTarget.value;
                  setCustomValue(val);
                  setLocalValue(val || undefined);
                  onPreview?.(val || undefined);
                }}
                style={{ flex: 1 }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleApplyCustom();
                  }
                }}
              />
            </Group>

            <Group grow mt="xs">
              <Button size="xs" onClick={handleApply}>
                Apply
              </Button>
              <Button variant="subtle" size="xs" color="red" onClick={handleClear}>
                Clear
              </Button>
            </Group>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
