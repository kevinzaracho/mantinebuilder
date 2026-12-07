/**
 * Font Picker - Main component that combines all font picker functionality
 *
 * Features:
 * - Search with debounce
 * - Category filtering (Serif, Sans, Display, etc.)
 * - Preview text customization
 * - Preview size slider
 * - Virtualized font list
 * - Recent fonts tracking
 */

import { Box, Divider, Stack, Tabs } from "@mantine/core";
import { IconClock, IconList } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { TypeFontFromList } from "../types";
import { FontSearchInput } from "./FontSearchInput";
import { FontCategoryFilter } from "./FontCategoryFilter";
import { FontPreviewControls } from "./FontPreviewControls";
import { FontList } from "./FontList";
import { useFontPickerState } from "./useFontPickerState";
import { useRecentFonts } from "./useRecentFonts";

interface FontPickerProps {
  /** Currently selected/previewing font ID */
  value: string | undefined;
  /** Currently applied font ID (shown as "Current" badge) */
  appliedValue?: string | undefined;
  /** Callback when a font is selected */
  onChange: (fontId: string) => void;
}

export function FontPicker({ value, appliedValue, onChange }: FontPickerProps) {
  const { t } = useTranslation("editor");
  const { state, setSearch, setCategory, setPreviewText, setPreviewSize } = useFontPickerState();

  const { recentFonts, addRecentFont } = useRecentFonts();

  // Fetch all fonts
  const queryFonts = useQuery({
    queryKey: ["font-list"],
    queryFn: async ({ signal }) => {
      const query = {
        subsets: "latin",
        type: "google",
      };

      const queryString = new URLSearchParams(query).toString();
      const url = `https://api.fontsource.org/v1/fonts?${queryString}`;

      const response = await fetch(url, { signal });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }

      const json = (await response.json()) as TypeFontFromList[];

      return json.filter((font) => font.subsets.includes("latin"));
    },
    staleTime: Infinity, // Font list doesn't change frequently
  });

  const handleSelect = (fontId: string) => {
    addRecentFont(fontId);
    onChange(fontId);
  };

  // Get recent fonts data
  const recentFontsData = queryFonts.data?.filter((f) => recentFonts.includes(f.id)) ?? [];

  // Sort by recent order
  const sortedRecentFonts = recentFonts
    .map((id) => recentFontsData.find((f) => f.id === id))
    .filter((f): f is TypeFontFromList => f !== undefined);

  const hasRecentFonts = sortedRecentFonts.length > 0;

  return (
    <Box w={380}>
      <Stack gap="sm">
        {/* Search Input */}
        <FontSearchInput value={state.search} onChange={setSearch} />

        {/* Category Filter */}
        <FontCategoryFilter value={state.category} onChange={setCategory} />

        <Divider />

        {/* Preview Controls */}
        <FontPreviewControls
          previewText={state.previewText}
          previewSize={state.previewSize}
          onPreviewTextChange={setPreviewText}
          onPreviewSizeChange={setPreviewSize}
        />

        <Divider />

        {/* Font List with optional Recent tab */}
        {hasRecentFonts ? (
          <Tabs defaultValue="all" variant="outline">
            <Tabs.List grow>
              <Tabs.Tab value="all" leftSection={<IconList size="0.875rem" />}>
                {t("allFonts")}
              </Tabs.Tab>
              <Tabs.Tab value="recent" leftSection={<IconClock size="0.875rem" />}>
                {t("recentFonts")}
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="all" pt="sm">
              <FontList
                fonts={queryFonts.data ?? []}
                search={state.search}
                category={state.category}
                selectedValue={value}
                appliedValue={appliedValue}
                previewText={state.previewText}
                previewSize={state.previewSize}
                onSelect={handleSelect}
                isLoading={queryFonts.isPending}
              />
            </Tabs.Panel>

            <Tabs.Panel value="recent" pt="sm">
              <FontList
                fonts={sortedRecentFonts}
                search=""
                category="all"
                selectedValue={value}
                appliedValue={appliedValue}
                previewText={state.previewText}
                previewSize={state.previewSize}
                onSelect={handleSelect}
                isLoading={false}
              />
            </Tabs.Panel>
          </Tabs>
        ) : (
          <FontList
            fonts={queryFonts.data ?? []}
            search={state.search}
            category={state.category}
            selectedValue={value}
            appliedValue={appliedValue}
            previewText={state.previewText}
            previewSize={state.previewSize}
            onSelect={handleSelect}
            isLoading={queryFonts.isPending}
          />
        )}
      </Stack>
    </Box>
  );
}
