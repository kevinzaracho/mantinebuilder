/**
 * Insert panel: a searchable catalog of components (grouped by category) and of sections (ready
 * blocks). Each entry has one Insert button; the parent decides where the node goes.
 *
 * Read-only mode keeps the catalog visible, so viewers can browse what the editor offers, and
 * disables every insert button.
 */

import {
  Box,
  Button,
  Chip,
  Group,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from "@mantine/core";
import { IconPlus, IconSearch } from "@tabler/icons-react";
import { createElement, useMemo, useState, type DragEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PageNode } from "@shared/schemas";
import { componentCategories } from "../mantine-components";
import { getCategoryIcon, getComponentIcon } from "../component-icons";
import { getTablerIcon } from "../tabler-icons";
import { describeComponent } from "../component-descriptions";
import { PALETTE_MIME, type PalettePayload } from "./palette-drag";
import { createNodeWithDefaults } from "../default-props";
import {
  instantiateSection,
  listSections,
  resolveSectionLanguage,
  SECTION_CATEGORIES,
  type SectionCategory,
  type SectionSummary,
} from "../sections";

export interface InsertPanelProps {
  /** Receives the node to insert. Where it goes is the parent's decision. */
  onInsert: (node: PageNode) => void;
  /** Disables every insert action. The catalog stays visible. */
  readOnly?: boolean;
}

type InsertTab = "components" | "sections";

/** Translation keys for the component categories (the Mantine names contain spaces). */
const CATEGORY_KEYS: Record<string, string> = {
  Custom: "custom",
  Layout: "layout",
  Inputs: "inputs",
  Combobox: "combobox",
  Buttons: "buttons",
  Navigation: "navigation",
  Feedback: "feedback",
  Overlays: "overlays",
  "Data display": "dataDisplay",
  Typography: "typography",
  Miscellaneous: "miscellaneous",
};

interface ComponentEntry {
  type: string;
  category: string;
}

/** Every insertable component type, with its category. Compound parts are included. */
const COMPONENT_ENTRIES: readonly ComponentEntry[] = Object.entries(componentCategories).flatMap(
  ([category, types]) => types.map((type) => ({ type, category })),
);

function searchTerms(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

/** Every term must appear in the joined, lowercased fields. */
function matchesTerms(terms: string[], fields: (string | undefined)[]): boolean {
  if (terms.length === 0) return true;
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function InsertPanel({ onInsert, readOnly = false }: InsertPanelProps) {
  const { t, i18n } = useTranslation("pages");
  const lang = resolveSectionLanguage(i18n.language);
  const [tab, setTab] = useState<InsertTab>("components");
  const [query, setQuery] = useState("");
  const [sectionCategory, setSectionCategory] = useState<SectionCategory | "all">("all");

  const terms = useMemo(() => searchTerms(query), [query]);
  const sections = useMemo(() => listSections(lang), [lang]);

  const categoryLabel = (category: string): string => {
    const key = CATEGORY_KEYS[category];
    return key ? t(`insert.componentCategories.${key}`) : category;
  };

  const components = useMemo(() => {
    const groups = new Map<string, { type: string; description: string | undefined }[]>();
    for (const entry of COMPONENT_ENTRIES) {
      const description = describeComponent(entry.type, lang);
      if (!matchesTerms(terms, [entry.type, entry.category, description])) continue;
      const list = groups.get(entry.category) ?? [];
      list.push({ type: entry.type, description });
      groups.set(entry.category, list);
    }
    return [...groups.entries()];
  }, [lang, terms]);

  const visibleSections = useMemo(
    () =>
      sections.filter(
        (section) =>
          (sectionCategory === "all" || section.category === sectionCategory) &&
          matchesTerms(terms, [
            section.name,
            section.description,
            t(`insert.sectionCategories.${section.category}`),
          ]),
      ),
    [sections, sectionCategory, terms, t],
  );

  const searchLabel =
    tab === "components" ? t("insert.searchComponents") : t("insert.searchSections");

  return (
    <Stack gap="sm" h="100%" mih={0} data-testid="insert-panel">
      <SegmentedControl
        fullWidth
        size="xs"
        aria-label={t("insert.tabsLabel")}
        value={tab}
        onChange={(value) => setTab(value === "sections" ? "sections" : "components")}
        data={[
          { value: "components", label: t("insert.tabComponents") },
          { value: "sections", label: t("insert.tabSections") },
        ]}
      />

      <TextInput
        size="xs"
        type="search"
        aria-label={searchLabel}
        placeholder={searchLabel}
        leftSection={<IconSearch size="0.875rem" />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />

      {tab === "sections" ? (
        <Chip.Group
          value={sectionCategory}
          onChange={(value) => setSectionCategory(value as SectionCategory | "all")}
          aria-label={t("insert.sectionFilter")}
        >
          <Group gap={6}>
            <Chip size="xs" value="all" variant="light">
              {t("insert.allSections")}
            </Chip>
            {SECTION_CATEGORIES.map((category) => (
              <Chip key={category} size="xs" value={category} variant="light">
                {t(`insert.sectionCategories.${category}`)}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      ) : null}

      {readOnly ? (
        <Text size="xs" c="dimmed" role="note">
          {t("insert.readOnly")}
        </Text>
      ) : null}

      <ScrollArea type="auto" offsetScrollbars style={{ flex: 1, minHeight: 0 }}>
        {tab === "components" ? (
          <Stack gap="md" pr="xs" data-testid="insert-components">
            {components.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="md">
                {t("insert.noComponents")}
              </Text>
            ) : null}
            {components.map(([category, entries]) => (
              <Box key={category} component="fieldset" style={FIELDSET_RESET}>
                <Text
                  component="legend"
                  size="xs"
                  fw={600}
                  c="dimmed"
                  tt="uppercase"
                  lts={0.5}
                  mb={4}
                >
                  {categoryLabel(category)}
                </Text>
                {entries.map((entry) => (
                  <InsertRow
                    key={entry.type}
                    name={entry.type}
                    description={entry.description}
                    icon={createElement(getComponentIcon(entry.type), { size: "0.875rem" })}
                    disabled={readOnly}
                    actionLabel={t("insert.add")}
                    insertLabel={t("insert.addLabel", { name: entry.type })}
                    payload={{ kind: "component", type: entry.type }}
                    onInsert={() => onInsert(createNodeWithDefaults(entry.type) as PageNode)}
                  />
                ))}
              </Box>
            ))}
          </Stack>
        ) : (
          <Stack gap="xs" pr="xs" data-testid="insert-sections">
            {visibleSections.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="md">
                {t("insert.noSections")}
              </Text>
            ) : null}
            {visibleSections.map((section) => (
              <InsertRow
                key={section.id}
                name={section.name}
                description={section.description}
                meta={t(`insert.sectionCategories.${section.category}`)}
                icon={sectionIcon(section)}
                disabled={readOnly}
                actionLabel={t("insert.add")}
                insertLabel={t("insert.addLabel", { name: section.name })}
                payload={{ kind: "section", id: section.id }}
                onInsert={() => {
                  const node = instantiateSection(section.id, lang);
                  if (node) onInsert(node);
                }}
              />
            ))}
          </Stack>
        )}
      </ScrollArea>
    </Stack>
  );
}

/** A fieldset used as a plain group: no border, padding or min-width from the user agent. */
const FIELDSET_RESET = { border: 0, margin: 0, padding: 0, minInlineSize: 0 } as const;

function sectionIcon(section: SectionSummary): ReactNode {
  const Icon = getTablerIcon(section.icon) ?? getCategoryIcon(section.category);
  return createElement(Icon, { size: "0.875rem" });
}

interface InsertRowProps {
  name: string;
  description: string | undefined;
  /** Small secondary label, such as a section's category. */
  meta?: string;
  icon: ReactNode;
  disabled: boolean;
  /** Accessible name of the button, for example "Add Button". Starts with the visible text. */
  insertLabel: string;
  actionLabel: string;
  /** What a drag of this row carries onto the layers tree. */
  payload: PalettePayload;
  onInsert: () => void;
}

/**
 * One insertable entry: icon, name, one-line description and an Add button. The row is also a drag
 * source: dropping it on the layers tree inserts it at the drop position.
 */
function InsertRow({
  name,
  description,
  meta,
  icon,
  disabled,
  insertLabel,
  actionLabel,
  payload,
  onInsert,
}: InsertRowProps) {
  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData(PALETTE_MIME, JSON.stringify(payload));
    // Firefox only starts a drag when some plain data is set as well.
    event.dataTransfer.setData("text/plain", name);
  };

  return (
    <Group
      gap="xs"
      wrap="nowrap"
      px={6}
      py={4}
      style={{ borderRadius: "var(--mantine-radius-sm)", cursor: disabled ? undefined : "grab" }}
      data-insert-row={name}
      draggable={!disabled}
      onDragStart={handleDragStart}
    >
      <ThemeIcon size="md" variant="light" color="gray" aria-hidden>
        {icon}
      </ThemeIcon>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" fw={500} lineClamp={1}>
          {name}
        </Text>
        {description || meta ? (
          <Text size="xs" c="dimmed" lineClamp={1}>
            {[meta, description].filter(Boolean).join(" · ")}
          </Text>
        ) : null}
      </div>
      <Button
        size="compact-xs"
        variant="light"
        aria-label={insertLabel}
        disabled={disabled}
        onClick={onInsert}
        leftSection={<IconPlus size="0.75rem" />}
      >
        {actionLabel}
      </Button>
    </Group>
  );
}
