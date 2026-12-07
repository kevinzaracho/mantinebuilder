import { describe, expect, it, vi } from "vite-plus/test";
import { render } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { parseSync } from "oxc-parser";
import { PageNodeSchema, type PageNode } from "@shared/schemas";
import { generatePageCode } from "@mantinebuilder/codegen";
import { mantineComponentsMap } from "@renderer/mantine-components";
import { tablerIconNames } from "@renderer/tabler-icons";
import { renderPage } from "@renderer/page-renderer";
import {
  instantiateSection,
  listSections,
  listSectionTemplates,
  countSectionsByCategory,
  SECTION_CATEGORIES,
  type SectionLanguage,
} from "./index";

const LANGUAGES: SectionLanguage[] = ["en", "es"];

/** RFC 4122 v4 UUIDs, numbered so every node in a test run gets a distinct id. */
function sequentialIds() {
  let counter = 0;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  };
}

function walk(nodes: PageNode[], visit: (node: PageNode) => void): void {
  for (const node of nodes) {
    visit(node);
    if (node.children) walk(node.children, visit);
    for (const value of Object.values(node.props ?? {})) {
      if (
        typeof value === "object" &&
        value !== null &&
        typeof (value as PageNode).type === "string"
      ) {
        walk([value as PageNode], visit);
      }
    }
  }
}

function build(id: string, lang: SectionLanguage): PageNode {
  const node = instantiateSection(id, lang, sequentialIds());
  if (!node) throw new Error(`Unknown section ${id}`);
  return node;
}

const templateIds = listSectionTemplates().map((template) => template.id);

describe("sections library", () => {
  it("has at least 16 sections, each in a known category", () => {
    expect(templateIds.length).toBeGreaterThanOrEqual(16);
    expect(new Set(templateIds).size).toBe(templateIds.length);
    for (const template of listSectionTemplates()) {
      expect(SECTION_CATEGORIES).toContain(template.category);
    }
    const counts = countSectionsByCategory();
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(templateIds.length);
  });

  it("covers the required kinds: heroes, features, pricing, FAQ, forms and dashboard", () => {
    const ids = new Set(templateIds);
    const required = [
      "hero-centered",
      "hero-split",
      "features-grid",
      "logos-cloud",
      "pricing-tiers",
      "testimonials-cards",
      "faq-accordion",
      "cta-banner",
      "stats-counters",
      "team-grid",
      "blog-cards",
      "contact-form",
      "newsletter-inline",
      "auth-sign-in",
      "footer-links",
      "dashboard-stats",
      "empty-state",
    ];
    expect(required.filter((id) => !ids.has(id))).toEqual([]);
  });

  it("lists every section with copy in both languages", () => {
    for (const lang of LANGUAGES) {
      const summaries = listSections(lang);
      expect(summaries).toHaveLength(templateIds.length);
      for (const summary of summaries) {
        const blanks = [summary.name, summary.description].filter((text) => text.trim() === "");
        expect({ id: summary.id, blanks }).toEqual({ id: summary.id, blanks: [] });
      }
    }
    const english = listSections("en").find((s) => s.id === "faq-accordion");
    const spanish = listSections("es").find((s) => s.id === "faq-accordion");
    expect(english?.name).toBe("FAQ");
    expect(spanish?.name).toBe("Preguntas frecuentes");
  });

  it("returns null for an unknown section id", () => {
    expect(instantiateSection("does-not-exist", "en")).toBeNull();
  });

  describe.each(templateIds.flatMap((id) => LANGUAGES.map((lang) => [id, lang] as const)))(
    "%s (%s)",
    (id, lang) => {
      it("validates against PageNodeSchema", () => {
        const node = build(id, lang);
        const result = PageNodeSchema.safeParse(node);
        expect(result.error?.issues ?? []).toEqual([]);
        expect(result.success).toBe(true);
      });

      it("uses only renderer components, valid Tabler icons and no unlocalized copy", () => {
        const node = build(id, lang);
        const nodes: PageNode[] = [node];
        const types: string[] = [];
        const icons: unknown[] = [];
        walk(nodes, (current) => {
          types.push(current.type);
          if (current.type === "TablerIcon") icons.push(current.props?.icon);
        });
        const unknownTypes = types.filter(
          (type) => type !== "TablerIcon" && !(type in mantineComponentsMap),
        );
        expect(unknownTypes).toEqual([]);
        const unknownIcons = icons.filter((icon) => !tablerIconNames.includes(String(icon)));
        expect(unknownIcons).toEqual([]);
        expect(JSON.stringify(nodes)).not.toContain(`"kind":"i18n"`);
        expect(node.meta?.label).toBe(listSections(lang).find((s) => s.id === id)?.name);
      });

      it("renders in jsdom without console errors", () => {
        const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
        try {
          const node = build(id, lang);
          const { container } = render(<MantineProvider>{renderPage([node])}</MantineProvider>);
          expect(container.querySelector("[data-page-root]")).not.toBeNull();
          expect(container.textContent?.trim().length ?? 0).toBeGreaterThan(0);
          expect(container.textContent).not.toContain("Unknown Component");
          expect(errors).not.toHaveBeenCalled();
        } finally {
          errors.mockRestore();
        }
      });

      it("exports to syntactically valid TSX with @mantinebuilder/codegen", () => {
        const node = build(id, lang);
        const { code, path } = generatePageCode([node], { componentName: "Section" });
        expect(path).toBe("src/pages/Section.tsx");
        const parsed = parseSync(path, code, { sourceType: "module", lang: "tsx" });
        expect(parsed.errors.map((error) => error.message)).toEqual([]);
        expect(code).toContain("export function Section()");
      });
    },
  );

  it("gives every inserted copy fresh ids", () => {
    const first = instantiateSection("hero-centered", "en");
    const second = instantiateSection("hero-centered", "en");
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    const ids = new Set<string>();
    walk([first!], (node) => ids.add(node.id));
    walk([second!], (node) => ids.add(node.id));
    expect(ids.size).toBeGreaterThan(20);
    expect(ids.has(first!.id)).toBe(true);
    expect(second!.id).not.toBe(first!.id);
  });
});
