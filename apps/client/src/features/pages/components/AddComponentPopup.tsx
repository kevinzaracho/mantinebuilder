/**
 * Add Component Popup
 *
 * Popup for selecting a Mantine component to add to the page.
 * Shows categories with hover to reveal components in secondary panel.
 * Supports keyboard navigation with arrow keys and Enter.
 */

import {
  ActionIcon,
  Box,
  Button,
  Divider,
  Paper,
  Popover,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { IconChevronLeft, IconChevronRight, IconPlus, IconSearch } from "@tabler/icons-react";
import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import fuzzysort from "fuzzysort";
import { componentCategories } from "../mantine-components";
import { getComponentIcon, getCategoryIcon } from "../component-icons";
import { focusOnMount } from "@mantinebuilder/shared/utils";

interface AddComponentPopupProps {
  onSelect: (type: string) => void;
  disabled?: boolean;
  buttonVariant?: "icon" | "button";
  buttonLabel?: string;
  tooltipLabel?: string;
  fullWidth?: boolean;
  /** Position of the submenu panel. Use "left" when in the aside/inspector */
  submenuPosition?: "left" | "right";
}

export function AddComponentPopup({
  onSelect,
  disabled = false,
  buttonVariant = "icon",
  buttonLabel,
  tooltipLabel,
  fullWidth = false,
  submenuPosition = "right",
}: AddComponentPopupProps) {
  const { t } = useTranslation("pages");
  const [opened, setOpened] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [isInSubmenu, setIsInSubmenu] = useState(false);
  const [submenuHighlightedIndex, setSubmenuHighlightedIndex] = useState(0);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const submenuScrollAreaRef = useRef<HTMLDivElement>(null);

  const effectiveButtonLabel = buttonLabel ?? t("addComponent");
  const effectiveTooltipLabel = tooltipLabel ?? t("addComponent");

  const handleOpenChange = useCallback((isOpened: boolean) => {
    setOpened(isOpened);
    if (!isOpened) {
      setSearch("");
      setActiveCategory(null);
      setHighlightedIndex(0);
      setIsInSubmenu(false);
      setSubmenuHighlightedIndex(0);
    }
  }, []);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.currentTarget.value);
    setActiveCategory(null);
    setHighlightedIndex(0);
    setIsInSubmenu(false);
  }, []);

  const handleSelect = useCallback(
    (type: string) => {
      onSelect(type);
      setOpened(false);
      setSearch("");
      setActiveCategory(null);
      setHighlightedIndex(0);
      setIsInSubmenu(false);
      setSubmenuHighlightedIndex(0);
    },
    [onSelect],
  );

  // Filter categories based on search using fuzzysort
  const filteredCategories = useMemo(() => {
    if (!search.trim()) {
      return componentCategories;
    }

    const result: Record<string, readonly string[]> = {};

    for (const [category, components] of Object.entries(componentCategories)) {
      // Check if category matches using fuzzysort
      const categoryMatch = fuzzysort.single(search, category);
      if (categoryMatch && categoryMatch.score > 0.3) {
        result[category] = components;
        continue;
      }

      // Filter components using fuzzysort
      const componentResults = fuzzysort.go(search, [...components], {
        threshold: 0.3,
        limit: 0,
      });

      if (componentResults.length > 0) {
        result[category] = componentResults.map((r) => r.target);
      }
    }

    return result;
  }, [search]);

  // Check if we're in search mode
  const isSearching = search.trim().length > 0;

  // Get all categories as array
  const categoryEntries = useMemo(() => {
    return Object.entries(filteredCategories);
  }, [filteredCategories]);

  // Get components for active category
  const activeCategoryComponents = useMemo(() => {
    if (!activeCategory) return [];
    const categories = filteredCategories as Record<string, readonly string[]>;
    const components = categories[activeCategory];
    return components ? [...components] : [];
  }, [activeCategory, filteredCategories]);

  // Flat list of all components (for search mode keyboard nav)
  const flatComponentList = useMemo(() => {
    if (!isSearching) return [];

    const result: string[] = [];
    for (const [, components] of categoryEntries) {
      result.push(...components);
    }
    return result;
  }, [isSearching, categoryEntries]);

  // Flat list of components grouped by category (for search mode)
  const flatSearchResults = useMemo(() => {
    if (!isSearching) return null;

    if (categoryEntries.length === 0) return [];

    return categoryEntries.map(([category, components]) => ({
      category,
      components: [...components],
    }));
  }, [isSearching, categoryEntries]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!opened) return;

      if (isSearching) {
        // Search mode: flat list navigation
        const maxIndex = flatComponentList.length - 1;

        switch (e.key) {
          case "ArrowDown":
            e.preventDefault();
            setHighlightedIndex((prev) => Math.min(prev + 1, maxIndex));
            break;
          case "ArrowUp":
            e.preventDefault();
            setHighlightedIndex((prev) => Math.max(prev - 1, 0));
            break;
          case "Enter":
            e.preventDefault();
            if (flatComponentList[highlightedIndex]) {
              handleSelect(flatComponentList[highlightedIndex]);
            }
            break;
          case "Escape":
            e.preventDefault();
            setOpened(false);
            break;
        }
      } else {
        // Category mode: two-panel navigation
        const maxCategoryIndex = categoryEntries.length - 1;
        const maxSubmenuIndex = activeCategoryComponents.length - 1;

        switch (e.key) {
          case "ArrowDown":
            e.preventDefault();
            if (isInSubmenu) {
              setSubmenuHighlightedIndex((prev) => Math.min(prev + 1, maxSubmenuIndex));
            } else {
              const newIndex = Math.min(highlightedIndex + 1, maxCategoryIndex);
              setHighlightedIndex(newIndex);
              // Activate category on highlight
              const categoryName = categoryEntries[newIndex]?.[0];
              if (categoryName) {
                setActiveCategory(categoryName);
                setSubmenuHighlightedIndex(0);
              }
            }
            break;
          case "ArrowUp":
            e.preventDefault();
            if (isInSubmenu) {
              setSubmenuHighlightedIndex((prev) => Math.max(prev - 1, 0));
            } else {
              const newIndex = Math.max(highlightedIndex - 1, 0);
              setHighlightedIndex(newIndex);
              // Activate category on highlight
              const categoryName = categoryEntries[newIndex]?.[0];
              if (categoryName) {
                setActiveCategory(categoryName);
                setSubmenuHighlightedIndex(0);
              }
            }
            break;
          case "ArrowRight":
            e.preventDefault();
            if (
              submenuPosition === "right" &&
              activeCategory &&
              activeCategoryComponents.length > 0
            ) {
              setIsInSubmenu(true);
              setSubmenuHighlightedIndex(0);
            } else if (submenuPosition === "left" && isInSubmenu) {
              setIsInSubmenu(false);
            }
            break;
          case "ArrowLeft":
            e.preventDefault();
            if (
              submenuPosition === "left" &&
              activeCategory &&
              activeCategoryComponents.length > 0
            ) {
              setIsInSubmenu(true);
              setSubmenuHighlightedIndex(0);
            } else if (submenuPosition === "right" && isInSubmenu) {
              setIsInSubmenu(false);
            }
            break;
          case "Enter":
            e.preventDefault();
            if (isInSubmenu && activeCategoryComponents[submenuHighlightedIndex]) {
              handleSelect(activeCategoryComponents[submenuHighlightedIndex]);
            } else if (!isInSubmenu && activeCategory && activeCategoryComponents.length > 0) {
              // Enter on category opens submenu
              setIsInSubmenu(true);
              setSubmenuHighlightedIndex(0);
            }
            break;
          case "Escape":
            e.preventDefault();
            if (isInSubmenu) {
              setIsInSubmenu(false);
            } else {
              setOpened(false);
            }
            break;
        }
      }
    },
    [
      opened,
      isSearching,
      flatComponentList,
      highlightedIndex,
      categoryEntries,
      isInSubmenu,
      submenuHighlightedIndex,
      activeCategoryComponents,
      activeCategory,
      submenuPosition,
      handleSelect,
    ],
  );

  // Scroll highlighted item into view
  useEffect(() => {
    if (!opened) return;

    const scrollIntoView = (container: HTMLDivElement | null, index: number) => {
      if (!container) return;
      const items = container.querySelectorAll("[data-nav-item]");
      const item = items[index] as HTMLElement;
      if (item) {
        item.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    };

    if (isSearching) {
      scrollIntoView(scrollAreaRef.current, highlightedIndex);
    } else if (isInSubmenu) {
      scrollIntoView(submenuScrollAreaRef.current, submenuHighlightedIndex);
    } else {
      scrollIntoView(scrollAreaRef.current, highlightedIndex);
    }
  }, [opened, isSearching, highlightedIndex, isInSubmenu, submenuHighlightedIndex]);

  // Initialize first category on open (adjusted during render, not in an effect)
  if (opened && !isSearching && categoryEntries.length > 0 && !activeCategory) {
    setActiveCategory(categoryEntries[0][0]);
    setHighlightedIndex(0);
  }

  // Build the search results with highlighting
  const renderSearchResults = () => {
    if (!flatSearchResults || flatSearchResults.length === 0) {
      return (
        <Text size="sm" c="dimmed" ta="center" py="md">
          {t("noComponentsFound")}
        </Text>
      );
    }

    let globalIndex = 0;
    return flatSearchResults.map(({ category, components }) => (
      <Stack key={category} gap={2}>
        <Divider
          label={category}
          labelPosition="left"
          styles={{
            label: { fontSize: "var(--mantine-font-size-xs)", fontWeight: 500 },
          }}
        />
        {components.map((comp) => {
          const currentIndex = globalIndex++;
          return (
            <ComponentButton
              key={comp}
              component={comp}
              onSelect={handleSelect}
              isHighlighted={currentIndex === highlightedIndex}
              onMouseEnter={() => setHighlightedIndex(currentIndex)}
            />
          );
        })}
      </Stack>
    ));
  };

  const trigger =
    buttonVariant === "icon" ? (
      <Tooltip label={effectiveTooltipLabel} disabled={disabled}>
        <ActionIcon
          size="md"
          variant="subtle"
          disabled={disabled}
          onClick={() => setOpened(!opened)}
          aria-label={effectiveTooltipLabel}
        >
          <IconPlus size="1rem" />
        </ActionIcon>
      </Tooltip>
    ) : (
      <Button
        size="xs"
        variant="light"
        leftSection={<IconPlus size="0.875rem" />}
        disabled={disabled}
        onClick={() => setOpened(!opened)}
        fullWidth={fullWidth}
      >
        {effectiveButtonLabel}
      </Button>
    );

  return (
    <Popover
      opened={opened}
      onChange={handleOpenChange}
      position="bottom-start"
      width={260}
      shadow="md"
    >
      <Popover.Target>{trigger}</Popover.Target>

      <Popover.Dropdown p={0} onKeyDown={handleKeyDown}>
        <Box
          p="xs"
          style={{
            borderBottom: "1px solid var(--mantine-color-default-border)",
          }}
        >
          <TextInput
            placeholder={t("searchComponents")}
            size="xs"
            leftSection={<IconSearch size="0.875rem" />}
            value={search}
            onChange={handleSearchChange}
            ref={focusOnMount}
          />
        </Box>

        <ScrollArea.Autosize mah={400} ref={scrollAreaRef}>
          <Stack gap={2} p="xs">
            {isSearching ? (
              renderSearchResults() /* Normal mode: category list with hover submenu */
            ) : categoryEntries.length > 0 ? (
              categoryEntries.map(([category], index) => (
                <CategoryButton
                  key={category}
                  category={category}
                  isActive={activeCategory === category}
                  isHighlighted={!isInSubmenu && index === highlightedIndex}
                  onHover={(cat) => {
                    setActiveCategory(cat);
                    setHighlightedIndex(index);
                    setIsInSubmenu(false);
                    setSubmenuHighlightedIndex(0);
                  }}
                  submenuPosition={submenuPosition}
                />
              ))
            ) : (
              <Text size="sm" c="dimmed" ta="center" py="md">
                {t("noComponentsFound")}
              </Text>
            )}
          </Stack>
        </ScrollArea.Autosize>

        {/* Secondary panel for components (only when not searching) */}
        {!isSearching && activeCategory && activeCategoryComponents.length > 0 && (
          <Paper
            shadow="md"
            p={0}
            withBorder
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              top: 0,
              ...(submenuPosition === "left"
                ? { right: "100%", marginRight: 4 }
                : { left: "100%", marginLeft: 4 }),
              minWidth: 200,
              maxWidth: 280,
              width: "max-content",
            }}
          >
            <ScrollArea.Autosize mah={400} type="scroll" scrollbars="y" ref={submenuScrollAreaRef}>
              <Stack gap={2} p="xs">
                {activeCategoryComponents.map((comp, index) => (
                  <ComponentButton
                    key={comp}
                    component={comp}
                    onSelect={handleSelect}
                    isHighlighted={isInSubmenu && index === submenuHighlightedIndex}
                    onMouseEnter={() => {
                      setIsInSubmenu(true);
                      setSubmenuHighlightedIndex(index);
                    }}
                  />
                ))}
              </Stack>
            </ScrollArea.Autosize>
          </Paper>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

// Memoized category button
interface CategoryButtonProps {
  category: string;
  isActive: boolean;
  isHighlighted: boolean;
  onHover: (category: string) => void;
  submenuPosition: "left" | "right";
}

const CategoryButton = React.memo(function CategoryButton({
  category,
  isActive,
  isHighlighted,
  onHover,
  submenuPosition,
}: CategoryButtonProps) {
  const iconElement = useMemo(
    () =>
      React.createElement(getCategoryIcon(category), {
        size: "0.75rem",
      }),
    [category],
  );

  const ChevronIcon = submenuPosition === "left" ? IconChevronLeft : IconChevronRight;

  return (
    <Button
      data-nav-item
      variant={isActive || isHighlighted ? "light" : "subtle"}
      size="xs"
      fullWidth
      justify="space-between"
      leftSection={
        submenuPosition === "left" ? (
          <ThemeIcon size="xs" variant="transparent">
            <ChevronIcon size="0.75rem" />
          </ThemeIcon>
        ) : (
          <ThemeIcon size="sm" variant="transparent">
            {iconElement}
          </ThemeIcon>
        )
      }
      rightSection={
        submenuPosition === "left" ? (
          <ThemeIcon size="sm" variant="transparent">
            {iconElement}
          </ThemeIcon>
        ) : (
          <ThemeIcon size="xs" variant="transparent">
            <ChevronIcon size="0.75rem" />
          </ThemeIcon>
        )
      }
      styles={{ label: { flex: 1, textAlign: "left" } }}
      onMouseEnter={() => onHover(category)}
    >
      {category}
    </Button>
  );
});

// Memoized component button
interface ComponentButtonProps {
  component: string;
  onSelect: (type: string) => void;
  isHighlighted?: boolean;
  onMouseEnter?: () => void;
}

const ComponentButton = React.memo(function ComponentButton({
  component,
  onSelect,
  isHighlighted = false,
  onMouseEnter,
}: ComponentButtonProps) {
  const iconElement = useMemo(
    () =>
      React.createElement(getComponentIcon(component), {
        size: "0.75rem",
      }),
    [component],
  );

  return (
    <Button
      data-nav-item
      variant={isHighlighted ? "light" : "subtle"}
      size="xs"
      fullWidth
      justify="space-between"
      leftSection={
        <ThemeIcon size="sm" variant="transparent">
          {iconElement}
        </ThemeIcon>
      }
      rightSection={
        <ThemeIcon size="xs" variant="transparent">
          <IconPlus size="0.75rem" />
        </ThemeIcon>
      }
      styles={{ label: { flex: 1, textAlign: "left" } }}
      onClick={() => onSelect(component)}
      onMouseEnter={onMouseEnter}
    >
      {component}
    </Button>
  );
});
