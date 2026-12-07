import type { MantineThemeOverride, PageNode, PageSettings } from "@mantinebuilder/shared/schemas";

/** One generated source file, plus the npm packages (and exact versions) it imports. */
export interface GeneratedFile {
  /** Path relative to the project root, e.g. `src/pages/Home.tsx`. */
  path: string;
  code: string;
  /** npm package name → exact version, for every package the file imports. */
  dependencies: Record<string, string>;
}

export interface GeneratedPage extends GeneratedFile {
  /** Exported component name. Can differ from the requested name to avoid import clashes. */
  componentName: string;
}

export interface PageCodeOptions {
  /** Requested component name. Sanitized to a PascalCase identifier. */
  componentName: string;
  /** Output language. Only the file extension changes: the page contains no type syntax. */
  language?: "tsx" | "jsx";
  /** Maps a font id (the `ff` prop value) to a CSS font-family. Unknown ids are kept as-is. */
  resolveFontFamily?: (fontId: string) => string | undefined;
  /** Emit a stub function for every event handler name string. Default true. */
  includeHandlers?: boolean;
  /**
   * Page canvas background (page settings). When set, the page root is a Box with this
   * background and full viewport height. Additive to the original spec.
   */
  canvasBackground?: string;
}

export interface ThemeCodeOptions {
  /** Default "ts". */
  language?: "ts" | "js";
  /** Name of the exported theme object. Default "theme". */
  exportName?: string;
}

export interface ProjectFont {
  id: string;
  family: string;
  googleFontsUrl?: string;
  /** Generic CSS family used as the fallback, e.g. "serif". Default "sans-serif". Additive. */
  category?: string;
  /**
   * Weights to request from Google Fonts. Additive. Google rejects weights a family does not
   * have, so only pass weights you know exist. Default: regular (400) only.
   */
  weights?: number[];
}

export interface ProjectPageInput {
  name: string;
  nodes: PageNode[];
  settings?: PageSettings;
}

export interface ProjectInput {
  name: string;
  theme: MantineThemeOverride;
  pages: ProjectPageInput[];
  fonts?: ProjectFont[];
}
