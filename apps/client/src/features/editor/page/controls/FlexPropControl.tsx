import {
  ActionIcon,
  Box,
  Button,
  Group,
  NumberInput,
  Popover,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { useState, useMemo } from "react";

type FlexMode = "preset" | "custom" | "advanced";

interface FlexValues {
  grow: number;
  shrink: number;
  basis: string;
}

export interface FlexPropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// Common flex presets with descriptive labels
const FLEX_PRESETS = [
  { value: "1", label: "1", description: "Grow equally" },
  { value: "auto", label: "auto", description: "Based on content" },
  { value: "none", label: "none", description: "No flex (0 0 auto)" },
  { value: "initial", label: "initial", description: "Shrink only (0 1 auto)" },
  { value: "0", label: "0", description: "Don't grow" },
  { value: "2", label: "2", description: "Grow 2x" },
] as const;

// Parse flex value into components
function parseFlexValue(value: string | undefined): FlexValues {
  if (!value) return { grow: 0, shrink: 1, basis: "auto" };

  const trimmed = value.trim();

  // Handle keywords
  if (trimmed === "none") return { grow: 0, shrink: 0, basis: "auto" };
  if (trimmed === "auto") return { grow: 1, shrink: 1, basis: "auto" };
  if (trimmed === "initial") return { grow: 0, shrink: 1, basis: "auto" };

  // Handle single number (flex-grow)
  if (/^\d+$/.test(trimmed)) {
    return { grow: parseInt(trimmed, 10), shrink: 1, basis: "0%" };
  }

  // Handle two values (grow shrink or grow basis)
  const parts = trimmed.split(/\s+/);
  if (parts.length === 2) {
    const first = parseFloat(parts[0]);
    const second = parts[1];
    if (/^\d+$/.test(second)) {
      // grow shrink
      return { grow: first, shrink: parseFloat(second), basis: "0%" };
    } else {
      // grow basis
      return { grow: first, shrink: 1, basis: second };
    }
  }

  // Handle three values (grow shrink basis)
  if (parts.length === 3) {
    return {
      grow: parseFloat(parts[0]) || 0,
      shrink: parseFloat(parts[1]) || 1,
      basis: parts[2],
    };
  }

  return { grow: 0, shrink: 1, basis: "auto" };
}

// Build flex value from components
function buildFlexValue(values: FlexValues): string {
  // Check for common keywords
  if (values.grow === 0 && values.shrink === 0 && values.basis === "auto") {
    return "none";
  }
  if (values.grow === 0 && values.shrink === 1 && values.basis === "auto") {
    return "initial";
  }
  if (
    values.grow === 1 &&
    values.shrink === 1 &&
    (values.basis === "auto" || values.basis === "0%")
  ) {
    return values.basis === "auto" ? "auto" : "1";
  }
  // Single value shorthand
  if (values.shrink === 1 && (values.basis === "0%" || values.basis === "0")) {
    return String(values.grow);
  }
  // Full value
  return `${values.grow} ${values.shrink} ${values.basis}`;
}

export function FlexPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: FlexPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [mode, setMode] = useState<FlexMode>("preset");
  const [localValue, setLocalValue] = useState<string>("");
  const [customInput, setCustomInput] = useState<string>("");
  const [flexValues, setFlexValues] = useState<FlexValues>({ grow: 0, shrink: 1, basis: "auto" });

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      const strValue = value !== undefined ? String(value) : "";
      setLocalValue(strValue);
      setCustomInput(strValue);
      setFlexValues(parseFlexValue(value));
    } else {
      // Popover closed without applying - clear preview
      onClearPreview?.();
    }
  };

  const hasChanges = useMemo(() => {
    const currentValue = value !== undefined ? String(value) : "";
    return localValue !== currentValue;
  }, [value, localValue]);

  const handlePresetClick = (preset: string) => {
    setLocalValue(preset);
    setCustomInput(preset);
    setFlexValues(parseFlexValue(preset));
    onPreview?.(preset);
  };

  const handleCustomChange = (input: string) => {
    setCustomInput(input);
    setLocalValue(input);
    setFlexValues(parseFlexValue(input));
    onPreview?.(input || undefined);
  };

  const handleAdvancedChange = (field: keyof FlexValues, val: number | string) => {
    const newValues = { ...flexValues, [field]: val };
    setFlexValues(newValues);
    const builtValue = buildFlexValue(newValues);
    setLocalValue(builtValue);
    setCustomInput("");
    onPreview?.(builtValue || undefined);
  };

  const handleApply = () => {
    onChange(localValue || undefined);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleClear = () => {
    setLocalValue("");
    setCustomInput("");
    setFlexValues({ grow: 0, shrink: 1, basis: "auto" });
    onChange(undefined);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const isSelected = (preset: string): boolean => {
    return localValue === preset;
  };

  const displayValue = value !== undefined ? String(value) : "–";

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
        opened={popoverOpened}
        onChange={handleOpenChange}
        position="left"
        withArrow
        shadow="md"
        width={280}
        keepMounted={false}
      >
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            onClick={() => handleOpenChange(!popoverOpened)}
            styles={{
              label: { fontFamily: "monospace" },
            }}
          >
            {displayValue}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            {/* Mode selector */}
            <SegmentedControl
              size="xs"
              value={mode}
              onChange={(val) => setMode(val as FlexMode)}
              data={[
                { label: "Presets", value: "preset" },
                { label: "Advanced", value: "advanced" },
                { label: "Custom", value: "custom" },
              ]}
            />

            {mode === "preset" && (
              <Box>
                <Text size="xs" c="dimmed" mb="xs">
                  Common Values
                </Text>
                <Stack gap="xs">
                  <Group gap="xs" grow>
                    {FLEX_PRESETS.slice(0, 3).map((preset) => (
                      <Button
                        key={preset.value}
                        size="xs"
                        variant={isSelected(preset.value) ? "filled" : "default"}
                        onClick={() => handlePresetClick(preset.value)}
                        title={preset.description}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </Group>
                  <Group gap="xs" grow>
                    {FLEX_PRESETS.slice(3).map((preset) => (
                      <Button
                        key={preset.value}
                        size="xs"
                        variant={isSelected(preset.value) ? "filled" : "default"}
                        onClick={() => handlePresetClick(preset.value)}
                        title={preset.description}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </Group>
                </Stack>
              </Box>
            )}

            {mode === "advanced" && (
              <Stack gap="xs">
                <Box>
                  <Text size="xs" c="dimmed" mb={4}>
                    Grow
                  </Text>
                  <NumberInput
                    size="xs"
                    min={0}
                    value={flexValues.grow}
                    onChange={(val) =>
                      handleAdvancedChange("grow", typeof val === "number" ? val : 0)
                    }
                    description="How much the item should grow"
                  />
                </Box>
                <Box>
                  <Text size="xs" c="dimmed" mb={4}>
                    Shrink
                  </Text>
                  <NumberInput
                    size="xs"
                    min={0}
                    value={flexValues.shrink}
                    onChange={(val) =>
                      handleAdvancedChange("shrink", typeof val === "number" ? val : 1)
                    }
                    description="How much the item should shrink"
                  />
                </Box>
                <Box>
                  <Text size="xs" c="dimmed" mb={4}>
                    Basis
                  </Text>
                  <Group gap="xs">
                    <TextInput
                      size="xs"
                      flex={1}
                      placeholder="auto, 0, 100px, 50%"
                      value={flexValues.basis}
                      onChange={(e) => handleAdvancedChange("basis", e.currentTarget.value)}
                    />
                    {flexValues.basis !== "auto" && (
                      <ActionIcon
                        size="sm"
                        variant="subtle"
                        onClick={() => handleAdvancedChange("basis", "auto")}
                      >
                        <IconX size={14} />
                      </ActionIcon>
                    )}
                  </Group>
                </Box>
                <Text size="xs" c="dimmed" ta="center" ff="monospace">
                  Result: {buildFlexValue(flexValues)}
                </Text>
              </Stack>
            )}

            {mode === "custom" && (
              <Box>
                <Text size="xs" c="dimmed" mb="xs">
                  Custom Value
                </Text>
                <TextInput
                  size="xs"
                  placeholder="e.g., 1, 0 1 auto, 2 1 100px"
                  value={customInput || localValue}
                  onChange={(e) => handleCustomChange(e.currentTarget.value)}
                />
                <Text size="xs" c="dimmed" mt="xs">
                  Format: grow | grow shrink | grow shrink basis
                </Text>
              </Box>
            )}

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
