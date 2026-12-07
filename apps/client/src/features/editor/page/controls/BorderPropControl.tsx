/**
 * Border Prop Control
 *
 * A border builder for component props. Allows crafting borders with:
 * - Width: Number input with unit selector (px, rem) or preset sizes (thin, medium, thick)
 * - Style: Select dropdown (solid, dashed, dotted, double, groove, ridge, inset, outset, none)
 * - Color: Color picker using Mantine theme colors or custom values
 *
 * Outputs in format: "1px solid var(--mantine-color-red-5)" or "1px solid red.5"
 */

import {
  ActionIcon,
  Box,
  Button,
  ColorInput,
  ColorSwatch,
  DEFAULT_THEME,
  Group,
  NumberInput,
  Popover,
  Select,
  SegmentedControl,
  Stack,
  Text,
  useMantineTheme,
} from "@mantine/core";
import { useState, useMemo, useRef, useEffect } from "react";

export interface BorderPropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// Border style options
const BORDER_STYLES = [
  { value: "none", label: "None" },
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
  { value: "double", label: "Double" },
  { value: "groove", label: "Groove" },
  { value: "ridge", label: "Ridge" },
  { value: "inset", label: "Inset" },
  { value: "outset", label: "Outset" },
] as const;

// Width unit options
const WIDTH_UNITS = [
  { value: "px", label: "px" },
  { value: "rem", label: "rem" },
] as const;

// All 10 shade indices (0-9)
const SHADE_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface ParsedBorder {
  width: number;
  unit: string;
  style: string;
  color: string | null;
}

function parseBorderValue(value: string | undefined): ParsedBorder {
  if (!value) {
    return { width: 1, unit: "px", style: "solid", color: null };
  }

  // Try to parse border shorthand: "1px solid red" or "0.25rem dashed blue.5"
  // Pattern: number + unit, style, color
  const match = value.match(
    /^([\d.]+)(px|rem|em)?\s+(none|solid|dashed|dotted|double|groove|ridge|inset|outset)\s*(.*)$/i,
  );

  if (match) {
    const [, widthStr, unit, style, color] = match;
    return {
      width: parseFloat(widthStr),
      unit: unit || "px",
      style: style.toLowerCase(),
      color: color?.trim() || null,
    };
  }

  // If it doesn't match, return defaults
  return { width: 1, unit: "px", style: "solid", color: null };
}

function buildBorderValue(parsed: ParsedBorder): string {
  const { width, unit, style, color } = parsed;

  if (style === "none") {
    return "none";
  }

  const widthPart = `${width}${unit}`;
  const colorPart = color || "currentColor";

  return `${widthPart} ${style} ${colorPart}`;
}

export function BorderPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: BorderPropControlProps) {
  const theme = useMantineTheme();
  const [popoverOpened, setPopoverOpened] = useState(false);

  // Local state for editing
  const [localWidth, setLocalWidth] = useState<number>(1);
  const [localUnit, setLocalUnit] = useState<string>("px");
  const [localStyle, setLocalStyle] = useState<string>("solid");
  const [localColor, setLocalColor] = useState<string | null>(null);
  const [customColorInput, setCustomColorInput] = useState("");

  const colors = theme.colors ?? DEFAULT_THEME.colors;
  const primaryShade = typeof theme.primaryShade === "number" ? theme.primaryShade : 6;

  // Parse the selected color to extract base color and shade
  const parsedColor = useMemo(() => {
    const colorValue = localColor;
    if (!colorValue) return null;

    // Check if it's a theme color with shade (e.g., "blue.5")
    const dotMatch = colorValue.match(/^([a-zA-Z]+)\.(\d)$/);
    if (dotMatch) {
      const [, baseColor, shadeStr] = dotMatch;
      const shade = parseInt(shadeStr, 10);
      if (colors[baseColor] && shade >= 0 && shade <= 9) {
        return { baseColor, shade, isThemeColor: true };
      }
    }

    // Check if it's just a theme color name (uses primary shade)
    if (colors[colorValue]) {
      return { baseColor: colorValue, shade: primaryShade, isThemeColor: true };
    }

    // It's a custom color (hex, rgb, etc.)
    return {
      baseColor: null,
      shade: null,
      isThemeColor: false,
      customValue: colorValue,
    };
  }, [localColor, colors, primaryShade]);

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      // Parse current value and set local state
      const parsed = parseBorderValue(value);
      setLocalWidth(parsed.width);
      setLocalUnit(parsed.unit);
      setLocalStyle(parsed.style);
      setLocalColor(parsed.color);
      setCustomColorInput(parsed.color || "");
    } else {
      // Popover closed without applying - clear preview
      onClearPreview?.();
    }
  };

  // Trigger preview when local values change (only when popover is open)
  const prevLocalValuesRef = useRef<string | null>(null);
  useEffect(() => {
    if (!popoverOpened) return;
    const currentValue = buildBorderValue({
      width: localWidth,
      unit: localUnit,
      style: localStyle,
      color: localColor,
    });
    // Only trigger if value actually changed
    if (prevLocalValuesRef.current !== currentValue) {
      prevLocalValuesRef.current = currentValue;
      onPreview?.(currentValue);
    }
  }, [popoverOpened, localWidth, localUnit, localStyle, localColor, onPreview]);

  const handleApply = () => {
    const newValue = buildBorderValue({
      width: localWidth,
      unit: localUnit,
      style: localStyle,
      color: localColor,
    });
    onChange(newValue);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleClear = () => {
    onChange(undefined);
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleColorSelect = (colorKey: string) => {
    // When selecting a base color, use the current shade if one was selected, otherwise use primary shade
    const currentShade = parsedColor?.shade;
    if (currentShade !== null && currentShade !== undefined && currentShade !== primaryShade) {
      setLocalColor(`${colorKey}.${currentShade}`);
      setCustomColorInput(`${colorKey}.${currentShade}`);
    } else {
      setLocalColor(colorKey);
      setCustomColorInput(colorKey);
    }
  };

  const handleShadeSelect = (shade: number) => {
    if (!parsedColor?.baseColor) return;
    // If shade is the primary shade, just use the color name
    let newColor: string;
    if (shade === primaryShade) {
      newColor = parsedColor.baseColor;
    } else {
      newColor = `${parsedColor.baseColor}.${shade}`;
    }
    setLocalColor(newColor);
    setCustomColorInput(newColor);
  };

  const handleCustomColorChange = (customValue: string) => {
    setCustomColorInput(customValue);
    setLocalColor(customValue || null);
  };

  // Calculate display color for the button preview
  const displayColor = useMemo(() => {
    const parsed = parseBorderValue(value);
    if (!parsed.color) return undefined;

    // Check if it's a theme color
    const dotMatch = parsed.color.match(/^([a-zA-Z]+)\.?(\d)?$/);
    if (dotMatch) {
      const [, baseColor, shadeStr] = dotMatch;
      const shade = shadeStr ? parseInt(shadeStr, 10) : primaryShade;
      if (colors[baseColor]) {
        return colors[baseColor]?.[shade];
      }
    }

    return parsed.color;
  }, [value, colors, primaryShade]);

  // Display value for button
  const displayValue = useMemo(() => {
    if (!value) return null;
    const parsed = parseBorderValue(value);
    if (parsed.style === "none") return "none";
    return `${parsed.width}${parsed.unit} ${parsed.style}`;
  }, [value]);

  // Calculate preview color in popover
  const previewColor = useMemo(() => {
    if (!localColor) return undefined;

    if (parsedColor?.isThemeColor && parsedColor.baseColor) {
      const shade = parsedColor.shade ?? primaryShade;
      return colors[parsedColor.baseColor]?.[shade];
    }

    return localColor;
  }, [localColor, parsedColor, colors, primaryShade]);

  // Check if there are changes to apply
  const hasChanges = useMemo(() => {
    const currentParsed = parseBorderValue(value);
    return (
      localWidth !== currentParsed.width ||
      localUnit !== currentParsed.unit ||
      localStyle !== currentParsed.style ||
      localColor !== currentParsed.color
    );
  }, [value, localWidth, localUnit, localStyle, localColor]);

  return (
    <Group justify="space-between">
      {(label || description) && (
        <Box>
          {label && <Text size="sm">{label}</Text>}
          {description && (
            <Text size="xs" c="dimmed">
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
          <Button
            variant="default"
            size="xs"
            onClick={() => handleOpenChange(!popoverOpened)}
            styles={{
              label: { gap: "0.25rem" },
            }}
          >
            {displayValue ? (
              <>
                {displayColor && <ColorSwatch color={displayColor} size="0.75rem" />}
                <Text size="xs">{displayValue}</Text>
              </>
            ) : (
              <Text size="xs" c="dimmed">
                –
              </Text>
            )}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm" w={260}>
            {/* Border Preview - compact */}
            <Box
              p="xs"
              style={{
                border:
                  localStyle === "none"
                    ? "1px dashed var(--mantine-color-dimmed)"
                    : `${localWidth}${localUnit} ${localStyle} ${previewColor || "currentColor"}`,
                borderRadius: "var(--mantine-radius-sm)",
                minHeight: 24,
              }}
            />

            {/* Style selector */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                Style
              </Text>
              <Select
                size="xs"
                value={localStyle}
                onChange={(val) => setLocalStyle(val || "solid")}
                data={BORDER_STYLES.map((s) => ({
                  value: s.value,
                  label: s.label,
                }))}
                comboboxProps={{ withinPortal: false }}
              />
            </Box>

            {/* Width controls - only show if style is not none */}
            {localStyle !== "none" && (
              <>
                <Box>
                  <Text size="xs" c="dimmed" mb="xs">
                    Width
                  </Text>
                  <Group gap="xs">
                    <NumberInput
                      size="xs"
                      value={localWidth}
                      onChange={(val) => setLocalWidth(Number(val) || 1)}
                      min={0}
                      step={localUnit === "rem" ? 0.125 : 1}
                      decimalScale={localUnit === "rem" ? 3 : 0}
                      style={{ flex: 1 }}
                    />
                    <SegmentedControl
                      size="xs"
                      value={localUnit}
                      onChange={setLocalUnit}
                      data={WIDTH_UNITS.map((u) => ({
                        value: u.value,
                        label: u.label,
                      }))}
                    />
                  </Group>
                </Box>

                {/* Color selector */}
                <Box>
                  <Text size="xs" c="dimmed" mb="xs">
                    Color
                  </Text>
                  <Box
                    display="grid"
                    style={{
                      gridTemplateColumns: "repeat(5, 1fr)",
                      gap: "0.5rem",
                    }}
                  >
                    {Object.keys(colors).map((colorKey) => {
                      const colorValue = colors[colorKey]?.[primaryShade];
                      if (!colorValue) return null;
                      const isSelected = parsedColor?.baseColor === colorKey;

                      return (
                        <ActionIcon
                          key={colorKey}
                          variant="transparent"
                          size="lg"
                          onClick={() => handleColorSelect(colorKey)}
                          style={{
                            outline: isSelected ? `2px solid ${colorValue}` : undefined,
                            outlineOffset: 2,
                          }}
                        >
                          <ColorSwatch color={colorValue} size="1.5rem" />
                        </ActionIcon>
                      );
                    })}
                  </Box>
                </Box>

                {/* Shade selector - only show when a theme color is selected */}
                {parsedColor?.isThemeColor && parsedColor.baseColor && (
                  <Box>
                    <Text size="xs" c="dimmed" mb="xs">
                      Shade
                    </Text>
                    <Box
                      display="grid"
                      style={{
                        gridTemplateColumns: "repeat(10, 1fr)",
                        gap: "0.25rem",
                      }}
                    >
                      {SHADE_INDICES.map((shade) => {
                        const shadeColor = colors[parsedColor.baseColor!]?.[shade];
                        if (!shadeColor) return null;
                        const isSelected = parsedColor.shade === shade;

                        return (
                          <ActionIcon
                            key={shade}
                            variant="transparent"
                            size="sm"
                            onClick={() => handleShadeSelect(shade)}
                            style={{
                              outline: isSelected ? `2px solid ${shadeColor}` : undefined,
                              outlineOffset: isSelected ? "1px" : undefined,
                              borderRadius: "var(--mantine-radius-xs)",
                            }}
                          >
                            <ColorSwatch color={shadeColor} size="1rem" />
                          </ActionIcon>
                        );
                      })}
                    </Box>
                  </Box>
                )}

                {/* Custom color input */}
                <Box>
                  <Text size="xs" c="dimmed" mb="xs">
                    Custom Color
                  </Text>
                  <ColorInput
                    size="xs"
                    placeholder="Enter color or pick"
                    value={customColorInput}
                    onChange={handleCustomColorChange}
                    popoverProps={{ withinPortal: false }}
                  />
                </Box>
              </>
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
