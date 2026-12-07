/**
 * ComboboxData Prop Control
 *
 * A control for editing data props that accept ComboboxData.
 * Supports Select, MultiSelect, Autocomplete, NativeSelect, SegmentedControl, TagsInput.
 *
 * Allows adding/removing/reordering options with value/label pairs.
 */

import {
  ActionIcon,
  Box,
  Button,
  Checkbox,
  Group,
  Paper,
  Popover,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconArrowDown,
  IconArrowUp,
  IconPlus,
  IconTrash,
  IconX,
  IconCheck,
  IconEdit,
} from "@tabler/icons-react";
import { useState, useCallback, useMemo } from "react";
import { useId } from "@mantine/hooks";
import { focusOnMount } from "@mantinebuilder/shared/utils";

/** Single option in ComboboxData */
export interface ComboboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** ComboboxData can be strings or option objects */
export type ComboboxData = (string | ComboboxOption)[];

interface ComboboxDataPropControlProps {
  label: string;
  value: ComboboxData | undefined;
  onChange: (value: ComboboxData | undefined) => void;
  description?: string;
}

/** Normalize data to always use option objects internally */
function normalizeData(data: ComboboxData | undefined): ComboboxOption[] {
  if (!data) return [];
  return data.map((item) => (typeof item === "string" ? { value: item, label: item } : item));
}

/** Option item row */
function OptionItem({
  option,
  index,
  total,
  onUpdate,
  onRemove,
  onMoveUp,
  onMoveDown,
}: {
  option: ComboboxOption & { id: string };
  index: number;
  total: number;
  onUpdate: (id: string, updates: Partial<ComboboxOption>) => void;
  onRemove: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(option.value === "");
  const [editValue, setEditValue] = useState(option.value);
  const [editLabel, setEditLabel] = useState(option.label);

  const handleSave = () => {
    if (editValue.trim()) {
      onUpdate(option.id, {
        value: editValue.trim(),
        label: editLabel.trim() || editValue.trim(),
      });
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    if (option.value === "") {
      // If it was a new empty option, remove it
      onRemove(option.id);
    } else {
      setEditValue(option.value);
      setEditLabel(option.label);
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <Paper p="xs" withBorder bg="var(--mantine-color-body)">
        <Stack gap="xs">
          <TextInput
            size="xs"
            placeholder="Value (required)"
            value={editValue}
            onChange={(e) => setEditValue(e.currentTarget.value)}
            ref={focusOnMount}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
              if (e.key === "Escape") handleCancel();
            }}
          />
          <TextInput
            size="xs"
            placeholder="Label (optional, defaults to value)"
            value={editLabel}
            onChange={(e) => setEditLabel(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
              if (e.key === "Escape") handleCancel();
            }}
          />
          <Group gap="xs" justify="flex-end">
            <ActionIcon size="xs" variant="subtle" onClick={handleCancel}>
              <IconX size={12} />
            </ActionIcon>
            <ActionIcon
              size="xs"
              variant="filled"
              color="blue"
              onClick={handleSave}
              disabled={!editValue.trim()}
            >
              <IconCheck size={12} />
            </ActionIcon>
          </Group>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper p={4} px="xs" withBorder bg="var(--mantine-color-body)">
      <Group gap="xs" wrap="nowrap">
        <Stack gap={0}>
          <ActionIcon
            size={14}
            variant="subtle"
            c="dimmed"
            disabled={index === 0}
            onClick={() => onMoveUp(option.id)}
          >
            <IconArrowUp size={10} />
          </ActionIcon>
          <ActionIcon
            size={14}
            variant="subtle"
            c="dimmed"
            disabled={index === total - 1}
            onClick={() => onMoveDown(option.id)}
          >
            <IconArrowDown size={10} />
          </ActionIcon>
        </Stack>

        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text size="xs" truncate fw={500}>
            {option.label}
          </Text>
          {option.label !== option.value && (
            <Text size="xs" c="dimmed" truncate>
              {option.value}
            </Text>
          )}
        </Box>

        <Tooltip label={option.disabled ? "Enable" : "Disable"} withArrow>
          <Checkbox
            size="xs"
            checked={!option.disabled}
            onChange={(e) => onUpdate(option.id, { disabled: !e.currentTarget.checked })}
            styles={{ input: { cursor: "pointer" } }}
          />
        </Tooltip>

        <ActionIcon
          size="xs"
          variant="subtle"
          onClick={() => {
            setEditValue(option.value);
            setEditLabel(option.label);
            setIsEditing(true);
          }}
        >
          <IconEdit size={12} />
        </ActionIcon>

        <ActionIcon size="xs" variant="subtle" color="red" onClick={() => onRemove(option.id)}>
          <IconTrash size={12} />
        </ActionIcon>
      </Group>
    </Paper>
  );
}

export function ComboboxDataPropControl({
  label,
  value,
  onChange,
  description,
}: ComboboxDataPropControlProps) {
  const [popoverOpened, setPopoverOpened] = useState(false);
  const idPrefix = useId();

  // Internal state with IDs
  const [localOptions, setLocalOptions] = useState<(ComboboxOption & { id: string })[]>([]);

  // Initialize local state when popover opens
  const handleOpenChange = useCallback(
    (opened: boolean) => {
      setPopoverOpened(opened);
      if (opened) {
        const normalized = normalizeData(value);
        setLocalOptions(normalized.map((opt, i) => ({ ...opt, id: `${idPrefix}-${i}` })));
      }
    },
    [value, idPrefix],
  );

  const handleAdd = useCallback(() => {
    const newId = `${idPrefix}-${Date.now()}`;
    setLocalOptions((prev) => [...prev, { id: newId, value: "", label: "", disabled: false }]);
  }, [idPrefix]);

  const handleUpdate = useCallback((id: string, updates: Partial<ComboboxOption>) => {
    setLocalOptions((prev) => prev.map((opt) => (opt.id === id ? { ...opt, ...updates } : opt)));
  }, []);

  const handleRemove = useCallback((id: string) => {
    setLocalOptions((prev) => prev.filter((opt) => opt.id !== id));
  }, []);

  const handleMoveUp = useCallback((id: string) => {
    setLocalOptions((prev) => {
      const index = prev.findIndex((opt) => opt.id === id);
      if (index <= 0) return prev;
      const newOptions = [...prev];
      [newOptions[index - 1], newOptions[index]] = [newOptions[index], newOptions[index - 1]];
      return newOptions;
    });
  }, []);

  const handleMoveDown = useCallback((id: string) => {
    setLocalOptions((prev) => {
      const index = prev.findIndex((opt) => opt.id === id);
      if (index < 0 || index >= prev.length - 1) return prev;
      const newOptions = [...prev];
      [newOptions[index], newOptions[index + 1]] = [newOptions[index + 1], newOptions[index]];
      return newOptions;
    });
  }, []);

  const handleApply = useCallback(() => {
    // Filter out empty values and convert to clean format
    const cleanData: ComboboxData = localOptions
      .filter((opt) => opt.value.trim())
      .map((opt) => {
        // If label equals value and not disabled, use simple string format
        if (opt.label === opt.value && !opt.disabled) {
          return opt.value;
        }
        // Otherwise use object format
        const item: ComboboxOption = { value: opt.value, label: opt.label };
        if (opt.disabled) item.disabled = true;
        return item;
      });

    onChange(cleanData.length > 0 ? cleanData : undefined);
    setPopoverOpened(false);
  }, [localOptions, onChange]);

  const handleClear = useCallback(() => {
    onChange(undefined);
    setLocalOptions([]);
    setPopoverOpened(false);
  }, [onChange]);

  // Display value
  const optionCount = useMemo(() => {
    const normalized = normalizeData(value);
    return normalized.length;
  }, [value]);

  const displayText = optionCount > 0 ? `${optionCount} options` : "Empty";

  const popoverContent = (
    <Popover
      withArrow
      opened={popoverOpened}
      onChange={handleOpenChange}
      position="left"
      width={320}
      keepMounted={false}
    >
      <Popover.Target>
        <Button size="xs" variant="default" onClick={() => handleOpenChange(!popoverOpened)}>
          {displayText}
        </Button>
      </Popover.Target>

      <Popover.Dropdown>
        <Stack gap="sm">
          <Group justify="space-between">
            <Text size="sm" fw={500}>
              Edit Options
            </Text>
            <ActionIcon size="xs" variant="subtle" onClick={() => setPopoverOpened(false)}>
              <IconX size={14} />
            </ActionIcon>
          </Group>

          {description && (
            <Text size="xs" c="dimmed">
              {description}
            </Text>
          )}

          <ScrollArea.Autosize mah={300} offsetScrollbars>
            <Stack gap={4}>
              {localOptions.map((option, index) => (
                <OptionItem
                  key={option.id}
                  option={option}
                  index={index}
                  total={localOptions.length}
                  onUpdate={handleUpdate}
                  onRemove={handleRemove}
                  onMoveUp={handleMoveUp}
                  onMoveDown={handleMoveDown}
                />
              ))}
            </Stack>
          </ScrollArea.Autosize>

          {localOptions.length === 0 && (
            <Text size="xs" c="dimmed" ta="center" py="md">
              No options yet. Click "Add Option" to create one.
            </Text>
          )}

          <Button
            size="xs"
            variant="light"
            leftSection={<IconPlus size={14} />}
            onClick={handleAdd}
            fullWidth
          >
            Add Option
          </Button>

          <Group justify="space-between" mt="xs">
            <Button size="xs" variant="subtle" color="red" onClick={handleClear}>
              Clear All
            </Button>
            <Button size="xs" onClick={handleApply}>
              Apply
            </Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );

  // If no label, render just the popover button
  if (!label) {
    return popoverContent;
  }

  return (
    <Group justify="space-between" wrap="nowrap">
      <Box style={{ minWidth: 0 }}>
        <Text size="sm">{label}</Text>
      </Box>
      {popoverContent}
    </Group>
  );
}
