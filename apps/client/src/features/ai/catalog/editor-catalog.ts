/**
 * The component catalog the AI works with, built from the page builder's own definitions: the
 * prop definitions, default props, palette categories, Tabler icon names and the font list. The
 * same function runs in the browser and in the headless end-to-end script, so both see one catalog.
 */

import { buildCatalog, type Catalog } from "@mantinebuilder/ai";
import { componentPropsMap } from "@features/pages/mantine-props";
import { getDefaultPropsForType } from "@features/pages/default-props";
import { componentCategories, mantineComponentsMap } from "@features/pages/mantine-components";
import { tablerIconNames } from "@features/pages/tabler-icons";

/**
 * `fonts` are Fontsource ids (`inter`, `roboto-slab`), the values a theme's fontFamily stores.
 * Without them `list_fonts` returns nothing, so pass the list the font picker already loads.
 */
export function buildEditorCatalog(fonts: readonly string[] = []): Catalog {
  // Only components the renderer can actually draw. The props map may hold entries the renderer
  // does not know, and Claude must never be offered those.
  const components = Object.fromEntries(
    Object.entries(componentPropsMap).filter(([type]) => type in mantineComponentsMap),
  );
  return buildCatalog({
    components,
    defaultProps: getDefaultPropsForType,
    categories: componentCategories,
    icons: tablerIconNames,
    fonts,
  });
}
