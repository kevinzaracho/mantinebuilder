/** Whole-project export: files for the Vite app, the zip and the StackBlitz payload. */

import { generateProjectFiles, zipProject, type ProjectFont } from "@mantinebuilder/codegen";
import type { MantineThemeOverride, PageNode, PageSettings } from "@shared/schemas";
import { toCodegenSettings } from "./code";
import { omitThemeDefaults } from "./theme-defaults";

/** A page ready to export. */
export interface ExportPage {
  id: string;
  name: string;
  nodes: PageNode[];
  settings: PageSettings | null;
}

/** Everything the project export reads, collected once. */
export interface ProjectSnapshot {
  name: string;
  /** Name of the theme being exported, or null for the default theme. */
  themeName: string | null;
  theme: MantineThemeOverride;
  pages: ExportPage[];
  fonts: ProjectFont[];
}

export function buildProjectFiles(snapshot: ProjectSnapshot): Record<string, string> {
  return generateProjectFiles({
    name: snapshot.name,
    theme: omitThemeDefaults(snapshot.theme),
    pages: snapshot.pages.map((page) => ({
      name: page.name,
      nodes: page.nodes,
      settings: toCodegenSettings(page.settings),
    })),
    fonts: snapshot.fonts,
  });
}

/** The zip as a downloadable Blob. The same files always give the same bytes. */
export function buildProjectZip(files: Readonly<Record<string, string>>): Blob {
  const bytes = zipProject(files);
  // Copy into a fresh ArrayBuffer: a Blob part cannot be backed by a SharedArrayBuffer.
  return new Blob([new Uint8Array(bytes)], { type: "application/zip" });
}

export function slugify(name: string, fallback = "mantinebuilder-app"): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug === "" ? fallback : slug;
}

export function projectArchiveName(projectName: string): string {
  return `${slugify(projectName)}.zip`;
}

/** File opened first in StackBlitz. App.tsx exists in every generated project. */
export const STACKBLITZ_OPEN_FILE = "src/App.tsx";

export function toStackblitzProject(
  title: string,
  description: string,
  files: Readonly<Record<string, string>>,
) {
  return { title, description, template: "node" as const, files: { ...files } };
}
