/**
 * Font List - Virtualized list of fonts with filtering
 */

import { Box, Text, Stack, Skeleton } from "@mantine/core";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import fuzzysort from "fuzzysort";
import { TypeFontFromList } from "../types";
import { FontCategory } from "./types";
import { FontListItem } from "./FontListItem";

interface FontListProps {
  fonts: TypeFontFromList[];
  search: string;
  category: FontCategory;
  selectedValue: string | undefined;
  appliedValue: string | undefined;
  previewText: string;
  previewSize: number;
  onSelect: (fontId: string) => void;
  isLoading?: boolean;
}

// Height of each font item (header + preview + padding)
const ITEM_HEIGHT = 60;
const LIST_HEIGHT = 280;

export function FontList({
  fonts,
  search,
  category,
  selectedValue,
  appliedValue,
  previewText,
  previewSize,
  onSelect,
  isLoading = false,
}: FontListProps) {
  const { t } = useTranslation("editor");
  const parentRef = useRef<HTMLDivElement>(null);

  // Filter by category
  const categoryFiltered = useMemo(() => {
    if (category === "all") {
      return fonts;
    }
    return fonts.filter((font) => font.category === category);
  }, [fonts, category]);

  // Filter by search
  const filteredFonts = useMemo(() => {
    if (search.length === 0) {
      return categoryFiltered;
    }

    return fuzzysort
      .go(search, categoryFiltered, {
        keys: ["family"],
        threshold: -10000,
        // fuzzysort v4 caps results at 10 by default; keep the full list.
        limit: 0,
      })
      .map((result) => result.obj);
  }, [categoryFiltered, search]);

  const virtualizer = useVirtualizer({
    count: filteredFonts.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ITEM_HEIGHT,
    overscan: 5,
  });

  if (isLoading) {
    return (
      <Stack gap="xs">
        {Array(5)
          .fill(0)
          .map((_, index) => (
            <Skeleton key={`skeleton-${index}`} height={ITEM_HEIGHT - 8} radius="sm" />
          ))}
      </Stack>
    );
  }

  if (filteredFonts.length === 0) {
    return (
      <Box py="xl" ta="center">
        <Text size="sm" c="dimmed">
          {t("noFontsFound")}
        </Text>
      </Box>
    );
  }

  return (
    <Box>
      <Box
        ref={parentRef}
        h={LIST_HEIGHT}
        style={{
          overflow: "hidden",
          overflowY: "auto",
        }}
      >
        <Box pos="relative" h={virtualizer.getTotalSize()}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const font = filteredFonts[virtualRow.index];
            if (!font) return null;

            return (
              <Box
                key={font.id}
                pos="absolute"
                top={0}
                left={0}
                w="100%"
                h={virtualRow.size}
                style={{
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <FontListItem
                  font={font}
                  isSelected={selectedValue === font.id}
                  isApplied={appliedValue === font.id}
                  previewText={previewText}
                  previewSize={previewSize}
                  onClick={() => onSelect(font.id)}
                />
              </Box>
            );
          })}
        </Box>
      </Box>

      {/* Footer with count */}
      <Text size="xs" c="dimmed" ta="center" mt="xs">
        {t("showingFonts", {
          count: filteredFonts.length,
          total: fonts.length,
        })}
      </Text>
    </Box>
  );
}
