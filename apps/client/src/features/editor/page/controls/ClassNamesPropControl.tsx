/**
 * ClassNames Prop Control
 *
 * Editor for the `classNames` prop (Styles API).
 * Maps component selectors to CSS class names.
 *
 * Format: { root: "my-class", label: "another-class", inner: "third-class" }
 *
 * @see https://mantine.dev/styles/styles-api/
 */

import { ActionIcon, Badge, Group, Stack, Text, TextInput, Tooltip } from "@mantine/core";
import { IconX } from "@tabler/icons-react";
import { useState, useCallback, useMemo } from "react";

export interface ClassNamesPropControlProps {
  label?: string;
  value: Record<string, string> | undefined;
  onChange: (value: Record<string, string> | undefined) => void;
  description?: string;
  /** Available selectors for this component */
  selectors: string[];
}

export function ClassNamesPropControl({
  label,
  value,
  onChange,
  description,
  selectors,
}: ClassNamesPropControlProps) {
  const [activeSelector, setActiveSelector] = useState<string | null>(null);

  // Selectors that have a value set
  const activeSelectors = useMemo(() => {
    return new Set(Object.keys(value ?? {}));
  }, [value]);

  const handleSelectorChange = useCallback(
    (selector: string, className: string) => {
      const updated = { ...value };
      if (className.trim()) {
        updated[selector] = className.trim();
      } else {
        delete updated[selector];
      }
      onChange(Object.keys(updated).length > 0 ? updated : undefined);
    },
    [value, onChange],
  );

  const handleClear = useCallback(
    (selector: string) => {
      const updated = { ...value };
      delete updated[selector];
      onChange(Object.keys(updated).length > 0 ? updated : undefined);
      if (activeSelector === selector) setActiveSelector(null);
    },
    [value, onChange, activeSelector],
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

      {/* Selector badges - click to toggle editing */}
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
            color={activeSelectors.has(selector) ? "blue" : "gray"}
            style={{ cursor: "pointer" }}
            onClick={() => setActiveSelector(activeSelector === selector ? null : selector)}
          >
            {selector}
          </Badge>
        ))}
      </Group>

      {/* Active selector input */}
      {activeSelector && (
        <Group gap="xs" wrap="nowrap">
          <Text size="xs" fw={500} c="dimmed" style={{ minWidth: 50 }}>
            .{activeSelector}
          </Text>
          <TextInput
            size="xs"
            placeholder="CSS class name"
            value={(value ?? {})[activeSelector] ?? ""}
            onChange={(e) => handleSelectorChange(activeSelector, e.currentTarget.value)}
            style={{ flex: 1 }}
            styles={{ input: { fontFamily: "monospace", fontSize: "var(--mantine-font-size-xs)" } }}
          />
          {activeSelectors.has(activeSelector) && (
            <Tooltip label="Clear">
              <ActionIcon
                size="xs"
                variant="subtle"
                color="red"
                onClick={() => handleClear(activeSelector)}
              >
                <IconX size="0.75rem" />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      )}

      {/* Show current values summary */}
      {activeSelectors.size > 0 && !activeSelector && (
        <Stack gap={2}>
          {Object.entries(value ?? {}).map(([selector, className]) => (
            <Group key={selector} gap="xs" wrap="nowrap">
              <Text size="xs" c="dimmed" ff="monospace">
                {selector}:
              </Text>
              <Text size="xs" ff="monospace" truncate style={{ flex: 1 }}>
                {className}
              </Text>
              <Tooltip label="Clear">
                <ActionIcon
                  size="xs"
                  variant="subtle"
                  color="red"
                  onClick={() => handleClear(selector)}
                >
                  <IconX size="0.75rem" />
                </ActionIcon>
              </Tooltip>
            </Group>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
