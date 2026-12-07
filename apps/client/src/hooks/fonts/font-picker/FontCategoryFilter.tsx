/**
 * Font Category Filter - SegmentedControl for filtering by font category
 */

import { SegmentedControl } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { FontCategory, FONT_CATEGORIES } from "./types";

interface FontCategoryFilterProps {
  value: FontCategory;
  onChange: (value: FontCategory) => void;
}

export function FontCategoryFilter({ value, onChange }: FontCategoryFilterProps) {
  const { t } = useTranslation("editor");

  const data = FONT_CATEGORIES.map((cat) => ({
    value: cat.value,
    label: t(cat.labelKey, cat.label),
  }));

  return (
    <SegmentedControl
      value={value}
      onChange={(val) => onChange(val as FontCategory)}
      data={data}
      size="xs"
      fullWidth
    />
  );
}
