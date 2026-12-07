/**
 * Link from the inspector header to the Mantine docs page of a component. Compound parts
 * (MenuDropdown, TabsList, CardSection...) link to the page of their parent component.
 */

/** Suffixes of compound parts, longest first where one ends another. */
const COMPOUND_SUFFIXES = [
  "Dropdown",
  "Section",
  "Chevron",
  "Control",
  "Divider",
  "Target",
  "Overlay",
  "Content",
  "Header",
  "Panel",
  "Items",
  "Group",
  "Title",
  "Label",
  "Close",
  "Body",
  "Root",
  "Item",
  "List",
  "Tab",
  "Step",
  "Option",
  "Thead",
  "Tbody",
  "Tfoot",
  "Tr",
  "Td",
  "Th",
  "Col",
  "Completed",
];

function kebabCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/** Docs page for a component type, or null for components without one (the Tabler icon). */
export function mantineDocsUrl(type: string): string | null {
  if (type === "TablerIcon") return null;
  let base = type;
  for (const suffix of COMPOUND_SUFFIXES) {
    if (base.endsWith(suffix) && base.length > suffix.length) {
      base = base.slice(0, -suffix.length);
      break;
    }
  }
  return `https://mantine.dev/core/${kebabCase(base)}/`;
}
