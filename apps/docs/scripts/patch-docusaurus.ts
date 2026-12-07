/**
 * Postinstall patch for Docusaurus 3.9.2 + Node 24 compatibility.
 *
 * Adds `require.resolveWeak` support to Docusaurus's SSG require function.
 * Without this, the SSG build fails with:
 *   TypeError: require.resolveWeak is not a function
 *
 * This is needed because Node 24's `createRequire` doesn't include
 * `resolveWeak`, which webpack's server bundle uses for lazy loading.
 */
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

const filePath = resolve(
  import.meta.dirname,
  "../../node_modules/@docusaurus/core/lib/ssg/ssgNodeRequire.js",
);

const content = readFileSync(filePath, "utf-8");

// Only patch if not already patched
if (!content.includes("resolveWeak")) {
  const patched = content.replace(
    "ssgRequireFunction.resolve = realRequire.resolve;",
    [
      "ssgRequireFunction.resolve = realRequire.resolve;",
      "    ssgRequireFunction.resolveWeak = function(id) { return id; };",
    ].join("\n"),
  );

  writeFileSync(filePath, patched, "utf-8");
  console.log("✅ Patched ssgNodeRequire.js for Node 24 compat (resolveWeak)");
} else {
  console.log("ℹ️  ssgNodeRequire.js already patched");
}
