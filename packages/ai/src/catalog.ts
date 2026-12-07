/**
 * The component catalog the AI works with. The client builds it from its own page builder
 * definitions (`componentPropsMap`, `getDefaultPropsForType`, `componentCategories`, the Tabler
 * icon names and the font list) and passes it in, so this package never imports React, the
 * renderer or the client.
 */

export interface CatalogOption {
  value: string;
  label?: string | undefined;
}

export interface CatalogNumberOption {
  value: number;
  label?: string | undefined;
}

/** Structural subset of the client's `PropDefinition`. Extra fields are ignored. */
export interface CatalogPropDefinition {
  name: string;
  type: string;
  label: string;
  description?: string | undefined;
  category?: string | undefined;
  defaultValue?: unknown;
  options?: readonly CatalogOption[] | undefined;
  numberOptions?: readonly CatalogNumberOption[] | undefined;
  priority?: number | undefined;
}

export interface CatalogSource {
  /** Component type to its props, as in `componentPropsMap` (apps/client/src/features/pages/mantine-props.ts). */
  components: Readonly<Record<string, readonly CatalogPropDefinition[]>>;
  /** Default props for a new node of a type (renderer `getDefaultPropsForType`). */
  defaultProps?: ((type: string) => Record<string, unknown>) | undefined;
  /** Category name to component types, for the prompt index (renderer `componentCategories`). */
  categories?: Readonly<Record<string, readonly string[]>> | undefined;
  /** Tabler icon names such as `IconStar`. When given, icon props are checked against it. */
  icons?: readonly string[] | undefined;
  /** Font family names the app can load (`@mantinebuilder/fonts`). */
  fonts?: readonly string[] | undefined;
}

export interface ComponentPropDocs {
  name: string;
  type: string;
  label: string;
  description?: string;
  /** True for slot props: the value is a nested node, not a plain value. */
  slot: boolean;
  options?: string[];
  numberOptions?: number[];
  default?: unknown;
}

export interface ComponentDocs {
  type: string;
  category?: string;
  defaultProps: Record<string, unknown>;
  props: ComponentPropDocs[];
}

export interface Catalog {
  /** Every component type, in source order. */
  readonly componentTypes: readonly string[];
  /** The icon names if the source provided them, otherwise undefined (icons are not checked). */
  readonly icons: readonly string[] | undefined;
  readonly fonts: readonly string[];
  hasComponent(type: string): boolean;
  findProp(type: string, name: string): CatalogPropDefinition | undefined;
  defaultProps(type: string): Record<string, unknown>;
  hasIcon(name: string): boolean;
  /** Fuzzy icon search over the icon names. Best matches first. */
  searchIcons(query: string, limit: number): string[];
  /** Fuzzy font search. An empty query returns the first `limit` fonts. */
  searchFonts(query: string, limit: number): string[];
  /** Full documentation for one component, or undefined for an unknown type. */
  docs(type: string): ComponentDocs | undefined;
  /**
   * Compact text index of every component (type, category, the most important props). It goes
   * into the stable system prompt. Full details come from `get_component_docs`.
   */
  index(): string;
}

/** Props listed per component in the prompt index. The rest are reachable through the docs tool. */
const INDEX_PROPS_PER_COMPONENT = 10;

export function buildCatalog(source: CatalogSource): Catalog {
  const componentTypes = Object.keys(source.components);
  const typeSet = new Set(componentTypes);
  const categoryOf = buildCategoryMap(source.categories);
  const propsByType = new Map<string, readonly CatalogPropDefinition[]>();
  for (const type of componentTypes) {
    propsByType.set(type, source.components[type] ?? []);
  }
  const icons = source.icons;
  const iconSet = icons ? new Set(icons) : undefined;
  const fonts = source.fonts ?? [];
  const defaultPropsOf = source.defaultProps ?? (() => ({}));

  const findProp = (type: string, name: string): CatalogPropDefinition | undefined =>
    propsByType.get(type)?.find((prop) => prop.name === name);

  const docs = (type: string): ComponentDocs | undefined => {
    const props = propsByType.get(type);
    if (!props) {
      return undefined;
    }
    const doc: ComponentDocs = {
      type,
      defaultProps: defaultPropsOf(type),
      props: props.map((prop) => {
        const entry: ComponentPropDocs = {
          name: prop.name,
          type: prop.type,
          label: prop.label,
          slot: prop.type === "slot",
        };
        if (prop.description) entry.description = prop.description;
        if (prop.options) entry.options = prop.options.map((option) => option.value);
        if (prop.numberOptions)
          entry.numberOptions = prop.numberOptions.map((option) => option.value);
        if (prop.defaultValue !== undefined) entry.default = prop.defaultValue;
        return entry;
      }),
    };
    const category = categoryOf.get(type);
    if (category) doc.category = category;
    return doc;
  };

  const index = (): string => {
    const lines: string[] = [];
    for (const type of componentTypes) {
      const props = [...(propsByType.get(type) ?? [])]
        .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
        .slice(0, INDEX_PROPS_PER_COMPONENT)
        .map((prop) => (prop.type === "slot" ? `${prop.name}:slot` : prop.name));
      const category = categoryOf.get(type);
      const head = category ? `${type} (${category})` : type;
      lines.push(props.length > 0 ? `- ${head}: ${props.join(", ")}` : `- ${head}`);
    }
    return lines.join("\n");
  };

  return {
    componentTypes,
    icons,
    fonts,
    hasComponent: (type) => typeSet.has(type),
    findProp,
    defaultProps: (type) => ({ ...defaultPropsOf(type) }),
    hasIcon: (name) => (iconSet ? iconSet.has(name) : true),
    searchIcons: (query, limit) => rankNames(icons ?? [], query, iconLabel, limit),
    searchFonts: (query, limit) => rankNames(fonts, query, (name) => name.toLowerCase(), limit),
    docs,
    index,
  };
}

function buildCategoryMap(
  categories: Readonly<Record<string, readonly string[]>> | undefined,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const [category, types] of Object.entries(categories ?? {})) {
    for (const type of types) {
      if (!map.has(type)) map.set(type, category);
    }
  }
  return map;
}

/** Icon names compare without the `Icon` prefix: `IconStar` matches `star` and `icon star`. */
function iconLabel(name: string): string {
  return name.replace(/^Icon/, "").toLowerCase();
}

/**
 * Ranks names against a query. Exact matches beat prefixes, prefixes beat substrings, and an
 * in-order subsequence (`hmpg` for `home-page`) is the weakest match. Ties sort alphabetically.
 */
export function rankNames(
  names: readonly string[],
  query: string,
  label: (name: string) => string,
  limit: number,
): string[] {
  const q = query.toLowerCase().replace(/[\s_-]+/g, "");
  const cap = Math.max(1, Math.min(limit, 100));
  if (q.length === 0) {
    return names.slice(0, cap);
  }
  const scored: { name: string; score: number }[] = [];
  for (const name of names) {
    const text = label(name).replace(/[\s_-]+/g, "");
    let score = 0;
    if (text === q) score = 100;
    else if (text.startsWith(q)) score = 80;
    else if (text.includes(q)) score = 60;
    else if (isSubsequence(q, text)) score = 30;
    if (score > 0) scored.push({ name, score });
  }
  scored.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return scored.slice(0, cap).map((entry) => entry.name);
}

function isSubsequence(needle: string, haystack: string): boolean {
  let position = 0;
  for (const char of haystack) {
    if (char === needle[position]) position += 1;
    if (position === needle.length) return true;
  }
  return needle.length === 0;
}
