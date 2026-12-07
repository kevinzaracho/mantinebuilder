/**
 * @mantinebuilder/examples
 *
 * Shared examples components for showcasing Mantine theme previews.
 * Used in AuthBackground and other showcase areas.
 */

// Main exports
export { Examples, ExamplesWithPadding } from "./components/Examples";
export { ExamplesBackground } from "./components/ExamplesBackground";
export { AutoScrollExamples } from "./components/AutoScrollExamples";

// Sample copy locale (en or es). The host can pass `locale` or wrap the gallery in the provider.
export {
  ExamplesLocaleProvider,
  detectExamplesLocale,
  examplesCopy,
  type ExamplesLocale,
} from "./copy";

// List exports (for aside/table of contents)
export { exampleComponents, exampleComponentsSorted } from "./components/exampleComponents";
