import type { ExamplesCopyKey } from "../copy";
import * as ExamplesComponents from "./examples-list";

/**
 * One entry per example, in export order. `labelKey` is the copy key for the legend, so the
 * gallery can show the component name in the active locale.
 */
const exampleComponents = Object.entries(ExamplesComponents).map(([name, Component]) => ({
  name: name.replace("Example", ""),
  labelKey: `component.${name.replace("Example", "")}` as ExamplesCopyKey,
  content: <Component />,
}));

const exampleComponentsSorted = [...exampleComponents]
  .map((component) => component.name)
  .sort((a, b) => a.localeCompare(b));

export { exampleComponents, exampleComponentsSorted };
