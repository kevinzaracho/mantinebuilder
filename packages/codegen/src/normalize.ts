/**
 * Mantine 8 → 9 prop migration for export. The rules live in `@mantinebuilder/shared` (migrations/),
 * the same module the editor and the renderer use, so the three cannot disagree on a prop name.
 * See normalize.test.ts for the cases the export depends on.
 */
export { migratePageNodesToV9 as normalizeNodes } from "@mantinebuilder/shared/migrations";
