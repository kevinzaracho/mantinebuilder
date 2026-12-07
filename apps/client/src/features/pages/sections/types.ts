import type { LocalizedText, SectionDraft } from "./build";

export const SECTION_CATEGORIES = ["marketing", "content", "forms", "layout", "app"] as const;

export type SectionCategory = (typeof SECTION_CATEGORIES)[number];

/** A ready-made block of page content, inserted as one root node. */
export interface SectionTemplate {
  /** Stable id. Never reuse an id for a different section. */
  id: string;
  category: SectionCategory;
  name: LocalizedText;
  description: LocalizedText;
  /** Tabler icon name shown in the insert panel. */
  icon: string;
  draft: SectionDraft;
}
