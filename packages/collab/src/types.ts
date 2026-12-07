import type { PageNode, PageSettings } from "@mantinebuilder/shared/schemas";

export type { PageNode, PageSettings };

/** Key of a server-side document: a page or a theme. */
export type DocKey = `page:${string}` | `theme:${string}`;

export interface PageDoc {
  nodes: PageNode[];
  settings?: PageSettings | undefined;
}

export interface ThemeDoc {
  json: Record<string, unknown>;
}

export type PageOp =
  | { t: "node.insert"; parentId: string | null; index: number; node: PageNode } // subtree
  | { t: "node.remove"; nodeId: string }
  | { t: "node.move"; nodeId: string; parentId: string | null; index: number }
  | {
      t: "node.props";
      nodeId: string;
      set?: Record<string, unknown> | undefined;
      unset?: string[] | undefined;
    }
  | {
      t: "node.meta";
      nodeId: string;
      set?: Record<string, unknown> | undefined;
      unset?: string[] | undefined;
    }
  | { t: "node.type"; nodeId: string; type: string }
  | { t: "page.settings"; settings: PageSettings | undefined }
  | { t: "page.replace"; nodes: PageNode[] };

export type ThemeOp =
  | { t: "theme.set"; path: (string | number)[]; value?: unknown } // value undefined → delete key
  | { t: "theme.replace"; json: Record<string, unknown> };

export type AnyOp = PageOp | ThemeOp;

/** An operation tagged with a client-unique id (used for acknowledgement and dedupe). */
export interface OpEnvelope<O = AnyOp> {
  id: string;
  op: O;
}
