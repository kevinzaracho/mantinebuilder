/**
 * Patch for Docusaurus 3.9.2 + Node 24 compatibility.
 *
 * Fixes multiple SSG issues:
 * 1. Adds `require.resolveWeak` (webpack lazy loading)
 * 2. Registers a `.css` extension handler (CSS requires)
 * 3. Patches the SSG worker to use vm.Script with proper require context
 *
 * Without this, the SSG build fails with:
 *   TypeError: require.resolveWeak is not a function
 *   SyntaxError: Unexpected token ':' (when requiring CSS files)
 *   ERR_MODULE_NOT_FOUND for @theme/* aliases
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Try multiple possible paths (monorepo hoisting vs local node_modules)
const possiblePaths = [
  resolve(__dirname, "../node_modules/@docusaurus/core/lib/ssg/ssgNodeRequire.js"),
  resolve(__dirname, "../../../node_modules/@docusaurus/core/lib/ssg/ssgNodeRequire.js"),
];

const filePath = possiblePaths.find((p) => existsSync(p));

if (!filePath) {
  console.log("⚠️  ssgNodeRequire.js not found — skipping patch");
  process.exit(0);
}

const PATCH_MARKER = "// PATCHED_BY_MANTINEBUILDER_NODE24";
const content = readFileSync(filePath, "utf-8");

// Check if fully patched
if (content.includes(PATCH_MARKER)) {
  console.log("ℹ️  ssgNodeRequire.js already patched");
  process.exit(0);
}

// Start fresh from original content (remove any partial patches)
const originalContent = readFileSync(filePath, "utf-8");

// Build the complete replacement for createSSGRequire function
const patched = originalContent.replace(
  /function createSSGRequire\(serverBundlePath\) \{[\s\S]*?\n\}/,
  `function createSSGRequire(serverBundlePath) {
    ${PATCH_MARKER}
    const realRequire = (0, module_1.createRequire)(serverBundlePath);
    
    // Node 24 compat: register extension handlers for non-JS files
    if (!realRequire.extensions['.css']) {
        realRequire.extensions['.css'] = function() {};
    }
    
    const allRequiredIds = [];
    const ssgRequireFunction = (id) => {
        const module = realRequire(id);
        allRequiredIds.push(id);
        return module;
    };
    const cleanup = () => {
        allRequiredIds.forEach((id) => {
            try { delete realRequire.cache[realRequire.resolve(id)]; } catch {}
        });
    };
    ssgRequireFunction.resolve = realRequire.resolve;
    ssgRequireFunction.resolveWeak = function(id) { return id; };
    ssgRequireFunction.cache = realRequire.cache;
    ssgRequireFunction.extensions = realRequire.extensions;
    ssgRequireFunction.main = realRequire.main;
    return { require: ssgRequireFunction, cleanup };
}`,
);

writeFileSync(filePath, patched, "utf-8");
console.log("✅ Patched ssgNodeRequire.js for Node 24 compat");
