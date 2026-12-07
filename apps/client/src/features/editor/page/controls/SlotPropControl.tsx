/**
 * Slot Prop Control
 *
 * A control for slot props (leftSection, rightSection, etc.)
 * that allows selecting an icon from Tabler Icons with virtualization.
 */

import {
  ActionIcon,
  Box,
  Button,
  Group,
  Popover,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconLayoutGrid,
  IconList,
  IconSearch,
  IconSquare,
  IconSquareFilled,
  IconX,
} from "@tabler/icons-react";
import { useState, useMemo, useCallback, createElement } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import fuzzysort from "fuzzysort";
import { tablerIconNames, getTablerIcon, popularIcons } from "@features/pages/tabler-icons";
import { focusOnMount } from "@mantinebuilder/shared/utils";

// Slot value interface - represents an icon configuration
export interface SlotValue {
  type: "TablerIcon";
  props: {
    icon: string;
    color?: string;
    size?: string;
    strokeWidth?: number;
  };
}

interface SlotPropControlProps {
  label: string;
  value: SlotValue | undefined;
  onChange: (value: SlotValue | undefined) => void;
  description?: string;
}

// Constants for virtualization
const GRID_COLS = 8; // Fixed 8 columns
const GRID_ITEM_SIZE = 36; // px - size of each icon button
const GRID_GAP = 4; // px - gap between items
const LIST_ITEM_HEIGHT = 32; // px
const CONTAINER_HEIGHT = 350; // px
const CONTAINER_PADDING = 8; // px
const GRID_WIDTH = CONTAINER_PADDING * 2 + GRID_COLS * GRID_ITEM_SIZE + (GRID_COLS - 1) * GRID_GAP; // Calculate exact width needed

export function SlotPropControl({ label, value, onChange, description }: SlotPropControlProps) {
  const [opened, setOpened] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [iconStyle, setIconStyle] = useState<"all" | "outline" | "filled">("all");
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);

  const currentIconName = value?.props?.icon || null;
  const CurrentIcon = currentIconName ? getTablerIcon(currentIconName) : null;

  const handleSelect = useCallback(
    (iconName: string) => {
      onChange({
        type: "TablerIcon",
        props: {
          icon: iconName,
          color: value?.props?.color || "currentColor",
          size: value?.props?.size || "1em",
          strokeWidth: value?.props?.strokeWidth || 2,
        },
      });
      setOpened(false);
      setSearch("");
    },
    [onChange, value],
  );

  const handleClear = useCallback(() => {
    onChange(undefined);
    setOpened(false);
    setSearch("");
  }, [onChange]);

  // Filter icons based on search and style
  const filteredIcons = useMemo(() => {
    // First apply style filter
    let styleFilteredIcons: string[];
    if (iconStyle === "filled") {
      styleFilteredIcons = tablerIconNames.filter((name: string) => name.endsWith("Filled"));
    } else if (iconStyle === "outline") {
      styleFilteredIcons = tablerIconNames.filter((name: string) => !name.endsWith("Filled"));
    } else {
      styleFilteredIcons = [...tablerIconNames];
    }

    if (!search.trim()) {
      // Show popular icons first (filtered by style), then all others
      const popularFiltered = popularIcons.filter((name: string) =>
        styleFilteredIcons.includes(name),
      );
      const otherFiltered = styleFilteredIcons.filter(
        (name: string) => !popularIcons.includes(name),
      );
      return [...popularFiltered, ...otherFiltered];
    }

    // Use fuzzysort for fuzzy search
    return fuzzysort
      .go(search, styleFilteredIcons, {
        threshold: 0.3,
        limit: 500,
      })
      .map((result) => result.target);
  }, [search, iconStyle]);

  // For grid view, group icons into rows with fixed column count
  const gridRows = useMemo(() => {
    const rows: string[][] = [];
    for (let i = 0; i < filteredIcons.length; i += GRID_COLS) {
      rows.push(filteredIcons.slice(i, i + GRID_COLS));
    }
    return rows;
  }, [filteredIcons]);

  // Virtualizer for grid view (virtualize rows)
  const gridVirtualizer = useVirtualizer({
    count: gridRows.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => GRID_ITEM_SIZE + GRID_GAP,
    overscan: 5,
    enabled: !!scrollElement,
  });

  // Virtualizer for list view
  const listVirtualizer = useVirtualizer({
    count: filteredIcons.length,
    getScrollElement: () => scrollElement,
    estimateSize: () => LIST_ITEM_HEIGHT,
    overscan: 10,
    enabled: !!scrollElement,
  });

  return (
    <Group justify="space-between">
      <Box>
        <Text size="sm">{label}</Text>
        {description && (
          <Text size="xs" c="dimmed">
            {description}
          </Text>
        )}
      </Box>

      <Group gap="xs">
        <Popover
          opened={opened}
          onChange={setOpened}
          position="bottom-end"
          shadow="md"
          width={viewMode === "grid" ? GRID_WIDTH : 280}
        >
          <Popover.Target>
            <Button
              variant="default"
              size="xs"
              onClick={() => setOpened((o) => !o)}
              leftSection={CurrentIcon ? createElement(CurrentIcon, { size: "1rem" }) : null}
            >
              {currentIconName ? currentIconName.replace(/^Icon/, "") : "Select icon"}
            </Button>
          </Popover.Target>

          <Popover.Dropdown p={0}>
            <Stack gap={0}>
              {/* Header with search and view toggle */}
              <Box
                p="xs"
                style={{
                  borderBottom: "1px solid var(--mantine-color-default-border)",
                }}
              >
                <Group gap="xs" mb="xs">
                  <SegmentedControl
                    size="xs"
                    value={iconStyle}
                    onChange={(v) => setIconStyle(v as "all" | "outline" | "filled")}
                    style={{ flex: 1 }}
                    data={[
                      {
                        value: "all",
                        label: "All",
                      },
                      {
                        value: "outline",
                        label: (
                          <Tooltip label="Outline icons">
                            <IconSquare size="0.875rem" />
                          </Tooltip>
                        ),
                      },
                      {
                        value: "filled",
                        label: (
                          <Tooltip label="Filled icons">
                            <IconSquareFilled size="0.875rem" />
                          </Tooltip>
                        ),
                      },
                    ]}
                  />
                  <SegmentedControl
                    size="xs"
                    value={viewMode}
                    onChange={(v) => setViewMode(v as "grid" | "list")}
                    data={[
                      {
                        value: "grid",
                        label: (
                          <Tooltip label="Grid view">
                            <IconLayoutGrid size="0.875rem" />
                          </Tooltip>
                        ),
                      },
                      {
                        value: "list",
                        label: (
                          <Tooltip label="List view">
                            <IconList size="0.875rem" />
                          </Tooltip>
                        ),
                      },
                    ]}
                  />
                </Group>
                <Group gap="xs" mb="xs">
                  <TextInput
                    placeholder="Search icons..."
                    size="xs"
                    leftSection={<IconSearch size="0.875rem" />}
                    value={search}
                    onChange={(e) => setSearch(e.currentTarget.value)}
                    style={{ flex: 1 }}
                    ref={focusOnMount}
                  />
                </Group>
                <Text size="xs" c="dimmed">
                  {filteredIcons.length} icons
                </Text>
              </Box>

              {/* Virtualized icons display */}
              <Box
                ref={setScrollElement}
                style={{
                  height: CONTAINER_HEIGHT,
                  overflow: "auto",
                }}
              >
                {viewMode === "grid" ? (
                  <div
                    style={{
                      height: `${gridVirtualizer.getTotalSize() + CONTAINER_PADDING * 2}px`,
                      width: "100%",
                      position: "relative",
                    }}
                  >
                    {gridVirtualizer.getVirtualItems().map((virtualRow) => {
                      const row = gridRows[virtualRow.index];
                      return (
                        <div
                          key={virtualRow.key}
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            height: `${GRID_ITEM_SIZE}px`,
                            transform: `translateY(${virtualRow.start + CONTAINER_PADDING}px)`,
                            display: "flex",
                            gap: `${GRID_GAP}px`,
                            paddingLeft: `${CONTAINER_PADDING}px`,
                          }}
                        >
                          {row.map((iconName) => (
                            <IconGridItem
                              key={iconName}
                              iconName={iconName}
                              isSelected={iconName === currentIconName}
                              onSelect={handleSelect}
                            />
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    style={{
                      height: `${listVirtualizer.getTotalSize() + CONTAINER_PADDING * 2}px`,
                      width: "100%",
                      position: "relative",
                    }}
                  >
                    {listVirtualizer.getVirtualItems().map((virtualItem) => {
                      const iconName = filteredIcons[virtualItem.index];
                      return (
                        <div
                          key={virtualItem.key}
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: `${virtualItem.size}px`,
                            transform: `translateY(${virtualItem.start + CONTAINER_PADDING}px)`,
                            paddingLeft: `${CONTAINER_PADDING}px`,
                            paddingRight: `${CONTAINER_PADDING}px`,
                          }}
                        >
                          <IconListItem
                            iconName={iconName}
                            isSelected={iconName === currentIconName}
                            onSelect={handleSelect}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {filteredIcons.length === 0 && (
                  <Text size="sm" c="dimmed" ta="center" py="xl">
                    No icons found
                  </Text>
                )}
              </Box>

              {/* Footer with clear button */}
              <Box
                p="xs"
                style={{
                  borderTop: "1px solid var(--mantine-color-default-border)",
                }}
              >
                <Button variant="subtle" size="xs" color="gray" fullWidth onClick={handleClear}>
                  Remove icon
                </Button>
              </Box>
            </Stack>
          </Popover.Dropdown>
        </Popover>

        {/* Clear button if there's a value */}
        {currentIconName && (
          <Tooltip label="Remove icon">
            <ActionIcon size="sm" variant="subtle" color="gray" onClick={handleClear}>
              <IconX size="0.875rem" />
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
    </Group>
  );
}

/**
 * Grid item for icon selection
 */
function IconGridItem({
  iconName,
  isSelected,
  onSelect,
}: {
  iconName: string;
  isSelected: boolean;
  onSelect: (name: string) => void;
}) {
  const Icon = getTablerIcon(iconName);

  if (!Icon) return null;

  return (
    <Tooltip label={iconName.replace(/^Icon/, "")} openDelay={300}>
      <ActionIcon
        variant={isSelected ? "filled" : "subtle"}
        size={GRID_ITEM_SIZE}
        onClick={() => onSelect(iconName)}
        aria-label={iconName}
      >
        {createElement(Icon, { size: "1.25rem" })}
      </ActionIcon>
    </Tooltip>
  );
}

/**
 * List item for icon selection
 */
function IconListItem({
  iconName,
  isSelected,
  onSelect,
}: {
  iconName: string;
  isSelected: boolean;
  onSelect: (name: string) => void;
}) {
  const Icon = getTablerIcon(iconName);

  if (!Icon) return null;

  return (
    <Button
      variant={isSelected ? "light" : "subtle"}
      size="xs"
      justify="flex-start"
      fullWidth
      leftSection={createElement(Icon, { size: "1rem" })}
      onClick={() => onSelect(iconName)}
    >
      {iconName.replace(/^Icon/, "")}
    </Button>
  );
}
