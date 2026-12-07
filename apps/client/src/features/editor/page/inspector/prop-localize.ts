/**
 * The inspector shows each prop's label and description in the UI language. The definitions in
 * mantine-props.ts are English; the Spanish text lives in prop-labels-es.ts, keyed by prop name
 * (and by "Component.prop" when one component needs its own wording). A prop without a Spanish
 * entry keeps its English text, so a new prop is never blank.
 */

import type { PropDefinition } from "@features/pages/mantine-props";
import { PROP_DESCRIPTIONS_ES, PROP_LABELS_ES } from "@features/pages/prop-labels-es";

export function localizePropDefinition(
  prop: PropDefinition,
  componentType: string,
  language: string,
): PropDefinition {
  if (language !== "es") return prop;

  const label =
    PROP_LABELS_ES[`${componentType}.${prop.name}`] ?? PROP_LABELS_ES[prop.name] ?? prop.label;
  const description =
    prop.description === undefined
      ? undefined
      : (PROP_DESCRIPTIONS_ES[prop.description] ?? prop.description);

  return { ...prop, label, description };
}

export function localizeProps(
  props: PropDefinition[],
  componentType: string,
  language: string,
): PropDefinition[] {
  return props.map((prop) => localizePropDefinition(prop, componentType, language));
}
