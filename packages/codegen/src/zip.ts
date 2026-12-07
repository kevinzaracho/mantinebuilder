import { strToU8, zipSync } from "fflate";

/**
 * Fixed entry time for every file, so the same project always zips to the same bytes.
 * Built from local components, so the DOS timestamp does not depend on the time zone.
 */
export const ZIP_ENTRY_DATE = new Date(1980, 0, 1, 0, 0, 0);

/** Zips a path → contents map (for example the output of generateProjectFiles). */
export function zipProject(files: Readonly<Record<string, string>>): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const path of Object.keys(files).sort()) {
    entries[path] = strToU8(files[path] ?? "");
  }
  return zipSync(entries, { level: 6, mtime: ZIP_ENTRY_DATE });
}
