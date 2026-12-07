/**
 * Regenerates src/routes/projects/default-theme.json from Mantine's DEFAULT_THEME. Run it after
 * bumping @mantine/core (`pnpm --filter @mantinebuilder/server run theme:default`) and commit the file.
 *
 * DEFAULT_THEME holds functions (variantColorResolver). JSON serialization drops them, which is
 * what a stored theme holds too: the client resolves colors itself.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_THEME } from "@mantine/core";

const OUTPUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/routes/projects/default-theme.json",
);

const serializable: unknown = JSON.parse(JSON.stringify(DEFAULT_THEME));
writeFileSync(OUTPUT, `${JSON.stringify(serializable, null, 2)}\n`);
console.log(`Wrote ${OUTPUT}`);
