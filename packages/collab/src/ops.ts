import type { AnyOp, DocKey, PageDoc, PageOp, ThemeDoc, ThemeOp } from "./types";
import { isPlainObject } from "./canonical";
import { applyPageOp } from "./page-ops";
import { applyThemeOp } from "./theme-ops";

const PAGE_OP_TYPES: ReadonlySet<string> = new Set([
  "node.insert",
  "node.remove",
  "node.move",
  "node.props",
  "node.meta",
  "node.type",
  "page.settings",
  "page.replace",
]);

const THEME_OP_TYPES: ReadonlySet<string> = new Set(["theme.set", "theme.replace"]);

function opTypeOf(op: unknown): string | undefined {
  if (typeof op !== "object" || op === null) return undefined;
  const t: unknown = (op as { t?: unknown }).t;
  return typeof t === "string" ? t : undefined;
}

export function isPageOp(op: unknown): op is PageOp {
  const t = opTypeOf(op);
  return t !== undefined && PAGE_OP_TYPES.has(t);
}

export function isThemeOp(op: unknown): op is ThemeOp {
  const t = opTypeOf(op);
  return t !== undefined && THEME_OP_TYPES.has(t);
}

function isPageDoc(doc: unknown): doc is PageDoc {
  return isPlainObject(doc) && Array.isArray((doc as { nodes?: unknown }).nodes);
}

function isThemeDoc(doc: unknown): doc is ThemeDoc {
  return isPlainObject(doc) && isPlainObject((doc as { json?: unknown }).json);
}

/** The kind of document a key names. Throws for a key that is neither page nor theme. */
export function docKind(key: DocKey): "page" | "theme" {
  if (key.startsWith("page:")) return "page";
  if (key.startsWith("theme:")) return "theme";
  throw new TypeError(`Not a document key: ${String(key)}`);
}

export function applyOp(doc: PageDoc, op: PageOp): PageDoc;
export function applyOp(doc: ThemeDoc, op: ThemeOp): ThemeDoc;
export function applyOp(doc: PageDoc | ThemeDoc, op: AnyOp): PageDoc | ThemeDoc;
/**
 * Dispatches on the op kind. An op that does not match the document kind is a no-op
 * (returns `doc` unchanged).
 */
export function applyOp(doc: PageDoc | ThemeDoc, op: AnyOp): PageDoc | ThemeDoc {
  if (isPageOp(op)) return isPageDoc(doc) ? applyPageOp(doc, op) : doc;
  if (isThemeOp(op)) return isThemeDoc(doc) ? applyThemeOp(doc, op) : doc;
  return doc;
}
