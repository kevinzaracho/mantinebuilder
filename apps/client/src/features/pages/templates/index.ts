/**
 * Page Templates
 *
 * Pre-built page templates that users can select when creating a new page.
 * Each template includes a name, description, and the DSL nodes.
 */

import type { PageNode } from "@shared/schemas";
import { landingTemplate } from "./landing";
import { authLoginTemplate } from "./auth-login";
import { contactTemplate } from "./contact";
import { pricingTemplate } from "./pricing";
import { dashboardTemplate } from "./dashboard";

export interface PageTemplate {
  id: string;
  name: string;
  description: string;
  category: "marketing" | "forms" | "utility";
  icon: string; // Tabler icon name
  nodes: PageNode[];
}

/**
 * All available page templates
 */
export const pageTemplates: PageTemplate[] = [
  {
    id: "blank",
    name: "Blank Page",
    description: "Start with a completely empty canvas",
    category: "utility",
    icon: "IconFile",
    nodes: [],
  },
  landingTemplate,
  pricingTemplate,
  authLoginTemplate,
  contactTemplate,
  dashboardTemplate,
];

/**
 * Get a template by ID
 */
export function getTemplateById(id: string): PageTemplate | undefined {
  return pageTemplates.find((t) => t.id === id);
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: PageTemplate["category"]): PageTemplate[] {
  return pageTemplates.filter((t) => t.category === category);
}
