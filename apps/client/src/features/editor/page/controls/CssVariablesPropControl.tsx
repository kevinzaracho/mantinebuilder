/**
 * CSS Variables Prop Control
 *
 * Editor for the `vars` prop (Styles API).
 * Maps component selectors to CSS variable overrides.
 *
 * Format: { root: { "--button-bg": "red", "--button-color": "#fff" } }
 *
 * The component knows which CSS variables are available for each selector
 * and provides them as autocompletable options.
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

export interface CssVariablesPropControlProps {
  label?: string;
  value: Record<string, Record<string, string>> | undefined;
  onChange: (value: Record<string, Record<string, string>> | undefined) => void;
  description?: string;
  /** Available selectors for this component */
  selectors: string[];
  /** Known CSS variables per selector */
  cssVariables: Record<string, string[]>;
}

export function CssVariablesPropControl({
  label,
  value,
  onChange,
  description,
  selectors,
  cssVariables,
}: CssVariablesPropControlProps) {
  const [activeSelector, setActiveSelector] = useState<string | null>(null);
  const [newVariable, setNewVariable] = useState("");
  const [newValue, setNewValue] = useState("");

  // Only show selectors that have CSS variables defined
  const selectorsWithVars = useMemo(() => {
    return selectors.filter((s) => (cssVariables[s]?.length ?? 0) > 0);
  }, [selectors, cssVariables]);

  // Selectors that have values set
  const activeSelectors = useMemo(() => {
    return new Set(
      Object.keys(value ?? {}).filter((k) => Object.keys((value ?? {})[k] ?? {}).length > 0),
    );
  }, [value]);

  const currentVars = useMemo(() => {
    if (!activeSelector || !value) return {};
    return value[activeSelector] ?? {};
  }, [activeSelector, value]);

  // Available variables for the active selector that haven't been set yet
  const availableVars = useMemo(() => {
    if (!activeSelector) return [];
    const knownVars = cssVariables[activeSelector] ?? [];
    const setVars = new Set(Object.keys(currentVars));
    return knownVars.filter((v) => !setVars.has(v));
  }, [activeSelector, cssVariables, currentVars]);

  const handleAddVariable = useCallback(() => {
    if (!activeSelector || !newVariable.trim()) return;
    const updated = { ...value };
    updated[activeSelector] = {
      ...updated[activeSelector],
      [newVariable.trim()]: newValue.trim(),
    };
    onChange(updated);
    setNewVariable("");
    setNewValue("");
  }, [activeSelector, value, onChange, newVariable, newValue]);

  const handleRemoveVariable = useCallback(
    (selector: string, variable: string) => {
      if (!value) return;
      const updated = { ...value };
      const selectorVars = { ...updated[selector] };
      delete selectorVars[variable];
      if (Object.keys(selectorVars).length > 0) {
        updated[selector] = selectorVars;
      } else {
        delete updated[selector];
      }
      onChange(Object.keys(updated).length > 0 ? updated : undefined);
    },
    [value, onChange],
  );

  const handleVariableValueChange = useCallback(
    (selector: string, variable: string, newVal: string) => {
      const updated = { ...value };
      updated[selector] = { ...updated[selector], [variable]: newVal };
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

  const handleQuickAdd = useCallback(
    (variable: string) => {
      if (!activeSelector) return;
      setNewVariable(variable);
      // Focus the value input
    },
    [activeSelector],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handleAddVariable();
      }
    },
    [handleAddVariable],
  );

  if (selectorsWithVars.length === 0) {
    return (
      <Stack gap="xs">
        {label && (
          <Text size="sm" fw={500}>
            {label}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          No CSS variables available for this component.
        </Text>
      </Stack>
    );
  }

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

      {/* Selector badges (only those with CSS vars) */}
      <Group gap={4}>
        {selectorsWithVars.map((selector) => (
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
            color={activeSelectors.has(selector) ? "violet" : "gray"}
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
                <Tooltip label="Clear all variables">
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

            {/* Existing variables */}
            {Object.entries(currentVars).map(([variable, val]) => (
              <Group key={variable} gap="xs" wrap="nowrap">
                <Text
                  size="xs"
                  ff="monospace"
                  c="dimmed"
                  style={{ minWidth: 100, flexShrink: 0 }}
                  truncate
                >
                  {variable}
                </Text>
                <TextInput
                  size="xs"
                  value={String(val)}
                  onChange={(e) =>
                    handleVariableValueChange(activeSelector, variable, e.currentTarget.value)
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
                    onClick={() => handleRemoveVariable(activeSelector, variable)}
                  >
                    <IconTrash size="0.75rem" />
                  </ActionIcon>
                </Tooltip>
              </Group>
            ))}

            {/* Quick-add available variables */}
            {availableVars.length > 0 && (
              <Stack gap={4}>
                <Text size="xs" c="dimmed">
                  Available variables:
                </Text>
                <Group gap={4}>
                  {availableVars.map((variable) => (
                    <Badge
                      key={variable}
                      size="xs"
                      variant="dot"
                      color="violet"
                      style={{ cursor: "pointer" }}
                      onClick={() => handleQuickAdd(variable)}
                    >
                      {variable}
                    </Badge>
                  ))}
                </Group>
              </Stack>
            )}

            {/* Add new variable */}
            <Group gap="xs" wrap="nowrap">
              <TextInput
                size="xs"
                placeholder="--var-name"
                value={newVariable}
                onChange={(e) => setNewVariable(e.currentTarget.value)}
                onKeyDown={handleKeyDown}
                style={{ flex: 1 }}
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
              color="violet"
              leftSection={<IconPlus size="0.75rem" />}
              onClick={handleAddVariable}
              disabled={!newVariable.trim()}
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
          {Object.entries(value ?? {}).map(([selector, vars]) => {
            const count = Object.keys(vars).length;
            if (count === 0) return null;
            return (
              <Group key={selector} gap="xs" wrap="nowrap">
                <Text size="xs" c="dimmed" ff="monospace">
                  {selector}
                </Text>
                <Text size="xs" c="dimmed">
                  ({count} {count === 1 ? "variable" : "variables"})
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
    </Stack>
  );
}
