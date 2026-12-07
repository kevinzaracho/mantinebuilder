/**
 * String Prop Control
 *
 * A text input for string props like children, label, etc.
 * Uses a Button with Popover pattern for compact display.
 *
 * PERFORMANCE OPTIMIZED VERSION:
 * - Uses local state for fast typing feedback
 * - Debounces updates to the store (300ms) for canvas re-renders
 * - Commits immediately on blur to prevent data loss
 * - Syncs from store when value changes externally
 */

import { Box, Button, Group, Popover, Stack, Text, TextInput, Textarea } from "@mantine/core";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { focusOnMount } from "@mantinebuilder/shared/utils";

export interface StringPropControlProps {
  label?: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  description?: string;
  placeholder?: string;
  multiline?: boolean;
  /** Node ID - used to detect node changes */
  nodeId?: string;
}

/**
 * Internal component for debounced multiline textarea.
 * Uses key-based reset for node changes (passed as key from parent).
 *
 * This is a "semi-controlled" component:
 * - Uses prop value directly as the source of truth
 * - Only overrides with local pending value while user is actively typing
 * - Pending value is cleared when committed or when prop changes (undo/redo)
 */
function DebouncedTextarea({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
}) {
  // Local value is always the source of truth for what's displayed
  const [localValue, setLocalValue] = useState(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Track the previous prop value to detect external changes (undo/redo)
  const [prevValue, setPrevValue] = useState(value);

  // Sync from store ONLY when not focused (external changes like undo/redo).
  // React-recommended render-time state adjustment pattern.
  if (value !== prevValue) {
    setPrevValue(value);
    if (!isFocused) {
      setLocalValue(value);
    }
  }

  const commitToStore = useCallback(
    (newValue: string) => {
      onChange(newValue || undefined);
    },
    [onChange],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.currentTarget.value;
      setLocalValue(newValue);

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        commitToStore(newValue);
        timerRef.current = null;
      }, 300);
    },
    [commitToStore],
  );

  const handleFocus = useCallback(() => {
    setIsFocused(true);
  }, []);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    commitToStore(localValue);
  }, [localValue, commitToStore]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <Textarea
      size="xs"
      value={localValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      autosize
      minRows={2}
      maxRows={6}
    />
  );
}

export function StringPropControl({
  label,
  value,
  onChange,
  description,
  placeholder,
  multiline = false,
  nodeId,
}: StringPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localValue, setLocalValue] = useState<string>("");

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalValue(value ?? "");
    }
  };

  const handleApply = () => {
    onChange(localValue || undefined);
    setPopoverOpened(false);
  };

  const handleClear = () => {
    setLocalValue("");
    onChange(undefined);
    setPopoverOpened(false);
  };

  const hasChanges = useMemo(() => {
    return localValue !== (value ?? "");
  }, [localValue, value]);

  // For multiline (children prop), use optimized local state with debounce
  // Key by nodeId to reset state when switching nodes
  if (multiline) {
    return (
      <Box>
        {label && (
          <Text size="sm" mb={4}>
            {label}
          </Text>
        )}
        {description && (
          <Text size="xs" c="dimmed" mb={4}>
            {description}
          </Text>
        )}
        <DebouncedTextarea
          key={nodeId}
          value={value ?? ""}
          onChange={onChange}
          placeholder={placeholder}
        />
      </Box>
    );
  }

  // Display value with CSS ellipsis for long text
  const displayValue = value || "–";

  const popoverContent = (
    <Popover
      withArrow
      opened={popoverOpened}
      onChange={handleOpenChange}
      width={250}
      position="left"
    >
      <Popover.Target>
        <Button size="xs" variant="default" onClick={() => handleOpenChange(!popoverOpened)}>
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: 120,
            }}
          >
            {displayValue}
          </span>
        </Button>
      </Popover.Target>

      <Popover.Dropdown>
        <Stack gap="sm">
          <TextInput
            size="xs"
            value={localValue}
            onChange={(e) => setLocalValue(e.currentTarget.value)}
            placeholder={placeholder}
            ref={focusOnMount}
          />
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
  );

  // If no label, render just the popover button
  if (!label && !description) {
    return popoverContent;
  }

  return (
    <Group justify="space-between" wrap="nowrap" align="center">
      <Box style={{ minWidth: 0 }}>
        {label && <Text size="sm">{label}</Text>}
        {description && (
          <Text size="xs" c="dimmed" lineClamp={1}>
            {description}
          </Text>
        )}
      </Box>
      {popoverContent}
    </Group>
  );
}
