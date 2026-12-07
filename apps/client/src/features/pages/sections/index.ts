/**
 * Sections library: ready-made, responsive blocks of page content.
 *
 * Each section is one root node (usually a Box or Stack) with its children, written in both
 * languages. Inserting a section creates a new tree with fresh ids, so the same section can be
 * added many times. Sections use only renderer components and Mantine 9 prop names.
 */

import { randomUuid } from "@mantinebuilder/shared/utils";
import type { PageNode } from "@shared/schemas";
import { instantiateDraft, type SectionLanguage } from "./build";
import { appSections } from "./app";
import { contentSections } from "./content";
import { formSections } from "./forms";
import { layoutSections } from "./layout";
import { marketingSections } from "./marketing";
import { SECTION_CATEGORIES, type SectionCategory, type SectionTemplate } from "./types";

export { SECTION_CATEGORIES, type SectionCategory, type SectionTemplate } from "./types";
export type { SectionLanguage } from "./build";

const TEMPLATES: readonly SectionTemplate[] = [
  ...marketingSections,
  ...contentSections,
  ...formSections,
  ...layoutSections,
  ...appSections,
];

/** A section as the insert panel shows it, in one language. */
export interface SectionSummary {
  id: string;
  category: SectionCategory;
  name: string;
  description: string;
  icon: string;
}

/** Every section template, in display order. */
export function listSectionTemplates(): readonly SectionTemplate[] {
  return TEMPLATES;
}

export function getSectionTemplate(id: string): SectionTemplate | undefined {
  return TEMPLATES.find((template) => template.id === id);
}

/** Maps an i18next language (such as "es-AR" or "en-US") to the section copy language. */
export function resolveSectionLanguage(language: string | undefined): SectionLanguage {
  return language?.toLowerCase().startsWith("es") ? "es" : "en";
}

/** Sections in one language, in display order. */
export function listSections(lang: SectionLanguage): SectionSummary[] {
  return TEMPLATES.map((template) => ({
    id: template.id,
    category: template.category,
    name: template.name[lang],
    description: template.description[lang],
    icon: template.icon,
  }));
}

/**
 * Build a section as a PageNode tree in one language. The root is labelled with the section's
 * name so it reads well in the layers tree. Returns null for an unknown id.
 */
export function instantiateSection(
  id: string,
  lang: SectionLanguage,
  newId: () => string = randomUuid,
): PageNode | null {
  const template = getSectionTemplate(id);
  if (!template) return null;
  return instantiateDraft({ ...template.draft, label: template.name }, lang, newId);
}

/** Count of sections per category, used by the insert panel's filter chips. */
export function countSectionsByCategory(): Record<SectionCategory, number> {
  const counts = Object.fromEntries(SECTION_CATEGORIES.map((category) => [category, 0])) as Record<
    SectionCategory,
    number
  >;
  for (const template of TEMPLATES) counts[template.category] += 1;
  return counts;
}
