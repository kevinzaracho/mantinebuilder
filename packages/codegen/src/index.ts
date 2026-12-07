/**
 * @mantinebuilder/codegen
 *
 * Pure functions that turn Mantine Builder pages and themes into React + Mantine 9 code.
 * No React, no DOM: runs in browsers, Cloudflare Workers and Node.
 */

export { generatePageCode } from "./page";
export { generateThemeCode } from "./theme-code";
export { generateProjectFiles } from "./project";
export { zipProject } from "./zip";
export { normalizeNodes as normalizePageNodesForMantine9 } from "./normalize";
export { GENERATED_VERSIONS } from "./versions";
export type {
  GeneratedFile,
  GeneratedPage,
  PageCodeOptions,
  ProjectFont,
  ProjectInput,
  ProjectPageInput,
  ThemeCodeOptions,
} from "./types";
