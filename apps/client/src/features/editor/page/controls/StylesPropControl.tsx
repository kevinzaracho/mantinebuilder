/**
 * Styles Prop Control
 *
 * Editor for the `styles` prop (Styles API).
 * Maps component selectors to inline CSS style objects.
 *
 * Format: { root: { color: "red", fontSize: 14 }, label: { fontWeight: 700 } }
 *
 * @see https://mantine.dev/styles/styles-api/
 */

import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { IconPlus, IconTrash, IconX } from "@tabler/icons-react";
import { useState, useCallback, useMemo } from "react";

export interface StylesPropControlProps {
  label?: string;
  value: Record<string, Record<string, string | number>> | undefined;
  onChange: (value: Record<string, Record<string, string | number>> | undefined) => void;
  description?: string;
  /** Available selectors for this component */
  selectors: string[];
}

/**
 * Common CSS property suggestions
 */
const CSS_PROPERTY_SUGGESTIONS = [
  "color",
  "backgroundColor",
  "fontSize",
  "fontWeight",
  "fontFamily",
  "padding",
  "paddingTop",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "margin",
  "marginTop",
  "marginBottom",
  "marginLeft",
  "marginRight",
  "border",
  "borderRadius",
  "borderColor",
  "borderWidth",
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
  "display",
  "flexDirection",
  "justifyContent",
  "alignItems",
  "gap",
  "position",
  "top",
  "right",
  "bottom",
  "left",
  "zIndex",
  "overflow",
  "opacity",
  "cursor",
  "textAlign",
  "textDecoration",
  "lineHeight",
  "letterSpacing",
  "boxShadow",
  "transition",
  "transform",
  "background",
  "backgroundImage",
  "backgroundSize",
];

export function StylesPropControl({
  label,
  value,
  onChange,
  description,
  selectors,
}: StylesPropControlProps) {
  const [activeSelector, setActiveSelector] = useState<string | null>(null);
  const [newProperty, setNewProperty] = useState("");
  const [newValue, setNewValue] = useState("");

  // Selectors that have values set
  const activeSelectors = useMemo(() => {
    return new Set(
      Object.keys(value ?? {}).filter((k) => Object.keys((value ?? {})[k] ?? {}).length > 0),
    );
  }, [value]);

  const currentStyles = useMemo(() => {
    if (!activeSelector || !value) return {};
    return value[activeSelector] ?? {};
  }, [activeSelector, value]);

  const handleAddProperty = useCallback(() => {
    if (!activeSelector || !newProperty.trim()) return;
    const updated = { ...value };
    updated[activeSelector] = {
      ...updated[activeSelector],
      [newProperty.trim()]: newValue.trim(),
    };
    onChange(updated);
    setNewProperty("");
    setNewValue("");
  }, [activeSelector, value, onChange, newProperty, newValue]);

  const handleRemoveProperty = useCallback(
    (selector: string, property: string) => {
      if (!value) return;
      const updated = { ...value };
      const selectorStyles = { ...updated[selector] };
      delete selectorStyles[property];
      if (Object.keys(selectorStyles).length > 0) {
        updated[selector] = selectorStyles;
      } else {
        delete updated[selector];
      }
      onChange(Object.keys(updated).length > 0 ? updated : undefined);
    },
    [value, onChange],
  );

  const handlePropertyValueChange = useCallback(
    (selector: string, property: string, newVal: string) => {
      const updated = { ...value };
      updated[selector] = { ...updated[selector], [property]: newVal };
      onChange(updated);
    },
    [value, onChange],
  );

  const handleClearSelector = useCallback(
    (selector: string) => {
      if (!value) return;
      const updated = { ...value };
      delete updated[selector];
      onChange(Object.keys(updated).length > 0 ? updated : undefined);
      if (activeSelector === selector) setActiveSelector(null);
    },
    [value, onChange, activeSelector],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handleAddProperty();
      }
    },
    [handleAddProperty],
  );

  return (
    <Stack gap="xs">
      {label && (
        <Text size="sm" fw={500}>
          {label}
        </Text>
      )}
      {description && (
        <Text size="xs" c="dimmed">
          {description}
        </Text>
      )}

      {/* Selector badges */}
      <Group gap={4}>
        {selectors.map((selector) => (
          <Badge
            key={selector}
            size="sm"
            variant={
              activeSelectors.has(selector)
                ? "filled"
                : activeSelector === selector
                  ? "light"
                  : "outline"
            }
            color={activeSelectors.has(selector) ? "teal" : "gray"}
            style={{ cursor: "pointer" }}
            onClick={() => setActiveSelector(activeSelector === selector ? null : selector)}
          >
            {selector}
          </Badge>
        ))}
      </Group>

      {/* Active selector editor */}
      {activeSelector && (
        <Paper withBorder p="xs">
          <Stack gap="xs">
            <Group justify="space-between">
              <Text size="xs" fw={600}>
                {activeSelector}
              </Text>
              {activeSelectors.has(activeSelector) && (
                <Tooltip label="Clear all styles">
                  <ActionIcon
                    size="xs"
                    variant="subtle"
                    color="red"
                    onClick={() => handleClearSelector(activeSelector)}
                  >
                    <IconX size="0.75rem" />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>

            {/* Existing properties */}
            {Object.entries(currentStyles).map(([prop, val]) => (
              <Group key={prop} gap="xs" wrap="nowrap">
                <Text size="xs" ff="monospace" c="dimmed" style={{ minWidth: 80, flexShrink: 0 }}>
                  {prop}
                </Text>
                <TextInput
                  size="xs"
                  value={String(val)}
                  onChange={(e) =>
                    handlePropertyValueChange(activeSelector, prop, e.currentTarget.value)
                  }
                  style={{ flex: 1 }}
                  styles={{
                    input: { fontFamily: "monospace", fontSize: "var(--mantine-font-size-xs)" },
                  }}
                />
                <Tooltip label="Remove">
                  <ActionIcon
                    size="xs"
                    variant="subtle"
                    color="red"
                    onClick={() => handleRemoveProperty(activeSelector, prop)}
                  >
                    <IconTrash size="0.75rem" />
                  </ActionIcon>
                </Tooltip>
              </Group>
            ))}

            {/* Add new property */}
            <Group gap="xs" wrap="nowrap">
              <TextInput
                size="xs"
                placeholder="property"
                value={newProperty}
                onChange={(e) => setNewProperty(e.currentTarget.value)}
                onKeyDown={handleKeyDown}
                style={{ flex: 1 }}
                list="css-styles-suggestions"
                styles={{
                  input: { fontFamily: "monospace", fontSize: "var(--mantine-font-size-xs)" },
                }}
              />
              <TextInput
                size="xs"
                placeholder="value"
                value={newValue}
                onChange={(e) => setNewValue(e.currentTarget.value)}
                onKeyDown={handleKeyDown}
                style={{ flex: 1 }}
                styles={{
                  input: { fontFamily: "monospace", fontSize: "var(--mantine-font-size-xs)" },
                }}
              />
            </Group>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size="0.75rem" />}
              onClick={handleAddProperty}
              disabled={!newProperty.trim()}
              fullWidth
            >
              Add
            </Button>
          </Stack>
        </Paper>
      )}

      {/* Summary when no selector is active */}
      {activeSelectors.size > 0 && !activeSelector && (
        <Stack gap={2}>
          {Object.entries(value ?? {}).map(([selector, styles]) => {
            const count = Object.keys(styles).length;
            if (count === 0) return null;
            return (
              <Group key={selector} gap="xs" wrap="nowrap">
                <Text size="xs" c="dimmed" ff="monospace">
                  {selector}
                </Text>
                <Text size="xs" c="dimmed">
                  ({count} {count === 1 ? "property" : "properties"})
                </Text>
                <Tooltip label="Clear">
                  <ActionIcon
                    size="xs"
                    variant="subtle"
                    color="red"
                    onClick={() => handleClearSelector(selector)}
                  >
                    <IconX size="0.75rem" />
                  </ActionIcon>
                </Tooltip>
              </Group>
            );
          })}
        </Stack>
      )}

      {/* Datalist for suggestions */}
      <datalist id="css-styles-suggestions">
        {CSS_PROPERTY_SUGGESTIONS.map((prop) => (
          <option key={prop} value={prop} aria-label={prop} />
        ))}
      </datalist>
    </Stack>
  );
}
