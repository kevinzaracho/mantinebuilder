/**
 * Drag payloads for the insert panel. A catalog entry dragged onto the layers tree carries one of
 * these; the tree turns it into a node at the drop position. Nothing else reads the MIME type, so
 * tree moves (which use the internal DnD state) and palette drops never collide.
 */

import type { PageNode } from "@shared/schemas";
import { createNodeWithDefaults } from "../default-props";
import { instantiateSection, type SectionLanguage } from "../sections";

/** Custom MIME type. Browsers expose it during dragover (as a type only, not its data). */
export const PALETTE_MIME = "application/x-mantinebuilder-palette";

export type PalettePayload = { kind: "component"; type: string } | { kind: "section"; id: string };

/** Whether a drag carries a palette entry. Works during dragover, when only the types are readable. */
export function isPaletteDrag(types: readonly string[]): boolean {
  return types.includes(PALETTE_MIME);
}

/** Parses the payload read on drop. Anything malformed yields null. */
export function readPalettePayload(raw: string): PalettePayload | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as { kind?: unknown; type?: unknown; id?: unknown };
  if (candidate.kind === "component" && typeof candidate.type === "string" && candidate.type) {
    return { kind: "component", type: candidate.type };
  }
  if (candidate.kind === "section" && typeof candidate.id === "string" && candidate.id) {
    return { kind: "section", id: candidate.id };
  }
  return null;
}

/** The node a payload stands for, in one language. Null for an unknown section. */
export function paletteNode(payload: PalettePayload, lang: SectionLanguage): PageNode | null {
  if (payload.kind === "component") {
    return createNodeWithDefaults(payload.type) as PageNode;
  }
  return instantiateSection(payload.id, lang);
}
