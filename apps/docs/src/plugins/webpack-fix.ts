/**
 * Docusaurus plugin placeholder.
 * The actual Node 24 fix is in scripts/patch-docusaurus.ts which
 * patches ssgNodeRequire.js to add require.resolveWeak support.
 */
import type { Plugin } from "@docusaurus/types";

export default function pluginPlaceholder(): Plugin {
  return {
    name: "docusaurus-plugin-mantinebuilder",
  };
}
