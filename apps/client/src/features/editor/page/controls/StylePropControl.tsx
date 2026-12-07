/**
 * Style Prop Control
 *
 * Editor for the `style` prop (inline CSS properties on root element).
 * Displays as a key-value editor where users can add CSS properties.
 * Values are stored as a Record<string, string | number>.
 *
 * @see https://mantine.dev/styles/style/
 */

import { ActionIcon, Button, Group, Paper, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useState, useCallback } from "react";

export interface StylePropControlProps {
  label?: string;
  value: Record<string, string | number> | undefined;
  onChange: (value: Record<string, string | number> | undefined) => void;
  description?: string;
}

/**
 * Common CSS property suggestions for autocomplete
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

export function StylePropControl({ label, value, onChange, description }: StylePropControlProps) {
  const [newProperty, setNewProperty] = useState("");
  const [newValue, setNewValue] = useState("");

  const entries = Object.entries(value ?? {});

  const handleAdd = useCallback(() => {
    if (!newProperty.trim()) return;
    const updated = { ...value, [newProperty.trim()]: newValue.trim() };
    onChange(updated);
    setNewProperty("");
    setNewValue("");
  }, [value, onChange, newProperty, newValue]);

  const handleRemove = useCallback(
    (key: string) => {
      if (!value) return;
      const updated = { ...value };
      delete updated[key];
      onChange(Object.keys(updated).length > 0 ? updated : undefined);
    },
    [value, onChange],
  );

  const handleValueChange = useCallback(
    (key: string, newVal: string) => {
      const updated = { ...value, [key]: newVal };
      onChange(updated);
    },
    [value, onChange],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handleAdd();
      }
    },
    [handleAdd],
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

      {/* Existing entries */}
      {entries.map(([key, val]) => (
        <Group key={key} gap="xs" wrap="nowrap">
          <TextInput
            size="xs"
            value={key}
            readOnly
            style={{ flex: 1 }}
            styles={{ input: { fontFamily: "monospace", fontSize: "var(--mantine-font-size-xs)" } }}
          />
          <TextInput
            size="xs"
            value={String(val)}
            onChange={(e) => handleValueChange(key, e.currentTarget.value)}
            style={{ flex: 1 }}
            styles={{ input: { fontFamily: "monospace", fontSize: "var(--mantine-font-size-xs)" } }}
          />
          <Tooltip label="Remove">
            <ActionIcon size="xs" variant="subtle" color="red" onClick={() => handleRemove(key)}>
              <IconTrash size="0.75rem" />
            </ActionIcon>
          </Tooltip>
        </Group>
      ))}

      {/* Add new entry */}
      <Paper withBorder p="xs">
        <Stack gap="xs">
          <Group gap="xs" wrap="nowrap">
            <TextInput
              size="xs"
              placeholder="property"
              value={newProperty}
              onChange={(e) => setNewProperty(e.currentTarget.value)}
              onKeyDown={handleKeyDown}
              style={{ flex: 1 }}
              list="css-property-suggestions"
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
            onClick={handleAdd}
            disabled={!newProperty.trim()}
            fullWidth
          >
            Add Property
          </Button>
        </Stack>
      </Paper>

      {/* Datalist for property suggestions */}
      <datalist id="css-property-suggestions">
        {CSS_PROPERTY_SUGGESTIONS.map((prop) => (
          <option key={prop} value={prop} aria-label={prop} />
        ))}
      </datalist>
    </Stack>
  );
}
