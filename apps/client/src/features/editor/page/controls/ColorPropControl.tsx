/**
 * Color Prop Control
 *
 * A color picker for component props, similar to PrimaryColorControl in theme editor.
 * Shows a grid of theme colors to select from, shade selector for the selected color,
 * and a text input for custom color values.
 */

import {
  ActionIcon,
  Box,
  Button,
  ColorSwatch,
  DEFAULT_THEME,
  Divider,
  Group,
  Popover,
  Stack,
  Text,
  TextInput,
  useMantineTheme,
} from "@mantine/core";
import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentThemeData } from "@providers/mantine/theme-context";

export interface ColorPropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  /** Called when the color changes in the popover (for live preview) */
  onPreview?: (value: string | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

// All 10 shade indices (0-9)
const SHADE_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function ColorPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: ColorPropControlProps) {
  const { t } = useTranslation("editor");
  const theme = useMantineTheme();
  // The palette of the project theme, the one the canvas renders with. The editor chrome theme
  // is only the fallback.
  const projectTheme = useCurrentThemeData();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localColor, setLocalColor] = useState<string | null>(null);
  const [customColorInput, setCustomColorInput] = useState("");

  const colors = projectTheme?.colors ?? theme.colors ?? DEFAULT_THEME.colors;
  const rawShade = projectTheme?.primaryShade ?? theme.primaryShade;
  const primaryShade = typeof rawShade === "number" ? rawShade : 6;

  // Parse the selected color to extract base color and shade
  const parsedColor = useMemo(() => {
    const colorValue = localColor ?? value;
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
    return { baseColor: null, shade: null, isThemeColor: false, customValue: colorValue };
  }, [localColor, value, colors, primaryShade]);

  const handleApply = () => {
    if (localColor !== null) {
      onChange(localColor);
    }
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleClear = () => {
    onChange(undefined);
    setLocalColor(null);
    setCustomColorInput("");
    onClearPreview?.();
    setPopoverOpened(false);
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalColor(value ?? null);
      setCustomColorInput(value ?? "");
    } else {
      // Popover closed without applying - clear preview
      onClearPreview?.();
      setLocalColor(null);
      setCustomColorInput("");
    }
  };

  const handleColorSelect = (colorKey: string) => {
    // When selecting a base color, use the current shade if one was selected, otherwise use primary shade
    const currentShade = parsedColor?.shade;
    let newColor: string;
    if (currentShade !== null && currentShade !== undefined && currentShade !== primaryShade) {
      newColor = `${colorKey}.${currentShade}`;
    } else {
      newColor = colorKey;
    }
    setLocalColor(newColor);
    setCustomColorInput(newColor);
    onPreview?.(newColor);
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
    onPreview?.(newColor);
  };

  const handleCustomColorChange = (customValue: string) => {
    setCustomColorInput(customValue);
    const newColor = customValue || null;
    setLocalColor(newColor);
    onPreview?.(newColor ?? undefined);
  };

  const selectedColor = localColor ?? value;

  // Check if there are changes to apply
  const hasChanges = localColor !== null && localColor !== (value ?? null);

  // Calculate display color for the button
  const displayColor = useMemo(() => {
    if (!selectedColor) return undefined;

    if (parsedColor?.isThemeColor && parsedColor.baseColor) {
      const shade = parsedColor.shade ?? primaryShade;
      return colors[parsedColor.baseColor]?.[shade];
    }

    // Return the custom color value directly
    return selectedColor;
  }, [selectedColor, parsedColor, colors, primaryShade]);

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

      <Popover withArrow opened={popoverOpened} onChange={handleOpenChange} keepMounted={false}>
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            aria-label={t("controls.selectColor", { name: label ?? t("controls.color") })}
            onClick={() => handleOpenChange(!popoverOpened)}
            leftSection={displayColor ? <ColorSwatch color={displayColor} size="1rem" /> : null}
          >
            {value || "–"}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            {/* Theme colors grid */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                {t("controls.themeColors")}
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
                        outlineOffset: isSelected ? "2px" : undefined,
                        borderRadius: "var(--mantine-radius-sm)",
                      }}
                    >
                      <ColorSwatch size="1.25rem" color={colorValue} />
                    </ActionIcon>
                  );
                })}
              </Box>
            </Box>

            {/* Shade selector - only show when a theme color is selected */}
            {parsedColor?.isThemeColor && parsedColor.baseColor && (
              <Box>
                <Text size="xs" c="dimmed" mb="xs">
                  {t("controls.shade")}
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
                        <ColorSwatch size="1rem" color={shadeColor} />
                      </ActionIcon>
                    );
                  })}
                </Box>
              </Box>
            )}

            <Divider />

            {/* Custom color input */}
            <Box>
              <Text size="xs" c="dimmed" mb="xs">
                {t("controls.customColor")}
              </Text>
              <TextInput
                size="xs"
                placeholder={t("controls.customColorPlaceholder")}
                value={customColorInput}
                onChange={(e) => handleCustomColorChange(e.currentTarget.value)}
              />
            </Box>

            <Group gap="xs">
              <Button
                size="xs"
                variant="subtle"
                onClick={handleClear}
                disabled={!value && !localColor}
              >
                {t("controls.clear")}
              </Button>
              <Button
                size="xs"
                onClick={handleApply}
                disabled={!hasChanges}
                style={{ marginLeft: "auto" }}
              >
                {t("controls.apply")}
              </Button>
            </Group>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
