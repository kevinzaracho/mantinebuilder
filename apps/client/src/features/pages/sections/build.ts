/**
 * Section authoring helpers.
 *
 * A section is written as a small draft tree: plain props, `L()` for bilingual copy and no ids.
 * `instantiateDraft` turns a draft into a PageNode tree for one language, with a fresh id for
 * every node (slot nodes included), so inserting the same section twice never shares ids.
 */

import type { PageNode } from "@shared/schemas";

export type SectionLanguage = "en" | "es";

const I18N = "i18n" as const;

/** Bilingual string. Resolved to one language when the section is instantiated. */
export interface LocalizedText {
  readonly kind: typeof I18N;
  readonly en: string;
  readonly es: string;
}

/** A node before ids and language are applied. */
export interface SectionDraft {
  type: string;
  props?: Record<string, unknown>;
  children?: SectionDraft[];
  /** Label shown in the layers tree (set on a section's root only). */
  label?: LocalizedText;
}

/** Bilingual copy. The es text is rioplatense ("vos"). */
export function L(en: string, es: string): LocalizedText {
  return { kind: I18N, en, es };
}

/** A node draft. Props set to `undefined` are dropped; empty child lists are omitted. */
export function N(
  type: string,
  props?: Record<string, unknown>,
  children?: SectionDraft[],
): SectionDraft {
  const draft: SectionDraft = { type };
  if (props !== undefined) {
    draft.props = Object.fromEntries(Object.entries(props).filter(([, v]) => v !== undefined));
  }
  if (children !== undefined && children.length > 0) draft.children = children;
  return draft;
}

/** A Tabler icon node, rendered by the renderer's TablerIcon. */
export function Icon(icon: string, props: Record<string, unknown> = {}): SectionDraft {
  return N("TablerIcon", { icon, color: "currentColor", size: "1.25rem", ...props });
}

/** Whether a value is bilingual copy. */
export function isLocalizedText(value: unknown): value is LocalizedText {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { kind?: unknown }).kind === I18N &&
    typeof (value as { en?: unknown }).en === "string"
  );
}

function isDraft(value: unknown): value is SectionDraft {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

function localizeValue(value: unknown, lang: SectionLanguage, newId: () => string): unknown {
  if (isLocalizedText(value)) return value[lang];
  if (Array.isArray(value)) return value.map((item) => localizeValue(item, lang, newId));
  if (isDraft(value)) return buildNode(value, lang, newId);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, localizeValue(item, lang, newId)]),
    );
  }
  return value;
}

function buildNode(draft: SectionDraft, lang: SectionLanguage, newId: () => string): PageNode {
  const node: PageNode = { id: newId(), type: draft.type };
  if (draft.props !== undefined) {
    node.props = localizeValue(draft.props, lang, newId) as Record<string, unknown>;
  }
  if (draft.children !== undefined) {
    node.children = draft.children.map((child) => buildNode(child, lang, newId));
  }
  if (draft.label !== undefined) {
    node.meta = { label: draft.label[lang] };
  }
  return node;
}

/**
 * Turn a section draft into a PageNode tree in one language. `newId` must return RFC 4122 UUIDs,
 * because the page schema checks them.
 */
export function instantiateDraft(
  draft: SectionDraft,
  lang: SectionLanguage,
  newId: () => string,
): PageNode {
  return buildNode(draft, lang, newId);
}
