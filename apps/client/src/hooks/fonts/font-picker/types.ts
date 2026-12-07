/**
 * Font Picker Types
 */

export type FontCategory = "all" | "serif" | "sans-serif" | "display" | "handwriting" | "monospace";

export interface FontPickerState {
  search: string;
  category: FontCategory;
  previewText: string;
  previewSize: number;
}

export const DEFAULT_PREVIEW_TEXT = "The quick brown fox jumps over the lazy dog";
export const DEFAULT_PREVIEW_SIZE = 18;
export const MIN_PREVIEW_SIZE = 12;
export const MAX_PREVIEW_SIZE = 48;

export const FONT_CATEGORIES: { value: FontCategory; label: string; labelKey: string }[] = [
  { value: "all", label: "All", labelKey: "fontCategoryAll" },
  { value: "serif", label: "Serif", labelKey: "fontCategorySerif" },
  { value: "sans-serif", label: "Sans", labelKey: "fontCategorySans" },
  { value: "display", label: "Display", labelKey: "fontCategoryDisplay" },
  { value: "handwriting", label: "Script", labelKey: "fontCategoryScript" },
  { value: "monospace", label: "Mono", labelKey: "fontCategoryMono" },
];
