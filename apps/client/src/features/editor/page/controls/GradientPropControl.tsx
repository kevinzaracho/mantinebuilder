/**
 * Gradient Prop Control
 *
 * A control for props that accept MantineGradient values.
 * Displays a popover with color selection for from/to and angle slider.
 * Uses local state while editing - changes are only applied when clicking Apply.
 */

import {
  ActionIcon,
  AngleSlider,
  Box,
  Button,
  ColorSwatch,
  DEFAULT_THEME,
  Group,
  Popover,
  Stack,
  Text,
  useMantineTheme,
} from "@mantine/core";
import { IconCircleArrowUp } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

export interface GradientValue {
  from: string;
  to: string;
  deg?: number;
}

export interface GradientPropControlProps {
  label: string;
  value: GradientValue | undefined;
  onChange: (value: GradientValue | undefined) => void;
  description?: string;
  /** Called when the value changes in the popover (for live preview) */
  onPreview?: (value: GradientValue | undefined) => void;
  /** Called when the popover closes without applying (to clear preview) */
  onClearPreview?: () => void;
}

export function GradientPropControl({
  label,
  value,
  onChange,
  description,
  onPreview,
  onClearPreview,
}: GradientPropControlProps) {
  const { t } = useTranslation("editor");
  const theme = useMantineTheme();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localGradient, setLocalGradient] = useState<GradientValue | null>(null);

  // Get default gradient from theme or fallback
  const defaultGradient = useMemo(
    () => theme.defaultGradient ?? DEFAULT_THEME.defaultGradient,
    [theme.defaultGradient],
  );

  // Display gradient (what's shown in the button) - uses saved value or default
  const displayGradient = useMemo(
    (): GradientValue => ({
      from: value?.from ?? defaultGradient?.from ?? "blue",
      to: value?.to ?? defaultGradient?.to ?? "cyan",
      deg: value?.deg ?? defaultGradient?.deg ?? 45,
    }),
    [value, defaultGradient],
  );

  // Current gradient being edited (local state while popover is open)
  const currentGradient = localGradient ?? displayGradient;

  // Gradient style for the button preview
  const gradientStyle = useMemo(() => {
    return `linear-gradient(${displayGradient.deg}deg, var(--mantine-color-${displayGradient.from}-filled), var(--mantine-color-${displayGradient.to}-filled))`;
  }, [displayGradient]);

  // Handle popover open/close
  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      // When opening, initialize local state with current value
      setLocalGradient({
        from: value?.from ?? defaultGradient?.from ?? "blue",
        to: value?.to ?? defaultGradient?.to ?? "cyan",
        deg: value?.deg ?? defaultGradient?.deg ?? 45,
      });
    } else {
      // When closing, discard local changes and clear preview
      setLocalGradient(null);
      onClearPreview?.();
    }
  };

  // Update local gradient (doesn't save yet)
  const updateLocalGradient = (updates: Partial<GradientValue>) => {
    const newGradient = {
      from: updates.from ?? localGradient?.from ?? defaultGradient?.from ?? "blue",
      to: updates.to ?? localGradient?.to ?? defaultGradient?.to ?? "cyan",
      deg: updates.deg ?? localGradient?.deg ?? defaultGradient?.deg ?? 45,
    };
    setLocalGradient(newGradient);
    onPreview?.(newGradient);
  };

  // Check if there are unsaved changes
  const hasChanges =
    localGradient &&
    (localGradient.from !== (value?.from ?? defaultGradient?.from ?? "blue") ||
      localGradient.to !== (value?.to ?? defaultGradient?.to ?? "cyan") ||
      localGradient.deg !== (value?.deg ?? defaultGradient?.deg ?? 45));

  // Apply changes
  const handleApply = () => {
    if (localGradient) {
      onChange(localGradient);
    }
    onClearPreview?.();
    setPopoverOpened(false);
    setLocalGradient(null);
  };

  // Clear value (use default)
  const handleClear = () => {
    onChange(undefined);
    onClearPreview?.();
    setPopoverOpened(false);
    setLocalGradient(null);
  };

  // Get available colors from theme
  const colorKeys = Object.keys(theme.colors ?? DEFAULT_THEME.colors);

  return (
    <Group justify="space-between" wrap="nowrap">
      <Box style={{ minWidth: 0, flex: 1 }}>
        <Text size="sm">{label}</Text>
        {description && (
          <Text size="xs" c="dimmed" lineClamp={1}>
            {description}
          </Text>
        )}
      </Box>

      <Popover
        withArrow
        width={280}
        opened={popoverOpened}
        onChange={handleOpenChange}
        position="bottom-end"
      >
        <Popover.Target>
          <Button
            variant="default"
            size="xs"
            onClick={() => setPopoverOpened((o) => !o)}
            leftSection={
              <IconCircleArrowUp
                size="1rem"
                style={{
                  rotate: `${displayGradient.deg}deg`,
                }}
              />
            }
          >
            <Box
              style={{
                width: "2rem",
                height: "0.875rem",
                borderRadius: "0.25rem",
                background: gradientStyle,
              }}
            />
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          <Stack gap="sm">
            {/* From color */}
            <Box>
              <Text size="xs" fw={500} mb={4}>
                {t("from")}
              </Text>
              <Box
                display="grid"
                style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: "0.375rem" }}
              >
                {colorKeys.map((colorKey) => {
                  const isSelected = currentGradient.from === colorKey;
                  return (
                    <ActionIcon
                      key={colorKey}
                      variant="transparent"
                      size="md"
                      onClick={() => updateLocalGradient({ from: colorKey })}
                      style={{
                        outline: isSelected
                          ? `2px solid var(--mantine-color-${colorKey}-filled)`
                          : undefined,
                        outlineOffset: isSelected ? "2px" : undefined,
                        borderRadius: "var(--mantine-radius-sm)",
                      }}
                    >
                      <ColorSwatch size="1rem" color={`var(--mantine-color-${colorKey}-filled)`} />
                    </ActionIcon>
                  );
                })}
              </Box>
            </Box>

            {/* To color */}
            <Box>
              <Text size="xs" fw={500} mb={4}>
                {t("to")}
              </Text>
              <Box
                display="grid"
                style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: "0.375rem" }}
              >
                {colorKeys.map((colorKey) => {
                  const isSelected = currentGradient.to === colorKey;
                  return (
                    <ActionIcon
                      key={colorKey}
                      variant="transparent"
                      size="md"
                      onClick={() => updateLocalGradient({ to: colorKey })}
                      style={{
                        outline: isSelected
                          ? `2px solid var(--mantine-color-${colorKey}-filled)`
                          : undefined,
                        outlineOffset: isSelected ? "2px" : undefined,
                        borderRadius: "var(--mantine-radius-sm)",
                      }}
                    >
                      <ColorSwatch size="1rem" color={`var(--mantine-color-${colorKey}-filled)`} />
                    </ActionIcon>
                  );
                })}
              </Box>
            </Box>

            {/* Angle */}
            <Group justify="space-between" align="center">
              <Text size="xs" fw={500}>
                {t("angle")}
              </Text>
              <AngleSlider
                aria-label={t("gradientAngle")}
                size={40}
                thumbSize={5}
                value={currentGradient.deg ?? 45}
                onChange={(deg) => updateLocalGradient({ deg })}
              />
            </Group>

            {/* Action buttons */}
            <Group gap="xs">
              {/* Clear button - only show if there's a saved value */}
              {value && (
                <Button
                  variant="subtle"
                  size="xs"
                  color="gray"
                  onClick={handleClear}
                  style={{ flex: 1 }}
                >
                  {t("clear")}
                </Button>
              )}

              {/* Apply button */}
              <Button size="xs" onClick={handleApply} disabled={!hasChanges} style={{ flex: 1 }}>
                {t("apply")}
              </Button>
            </Group>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
