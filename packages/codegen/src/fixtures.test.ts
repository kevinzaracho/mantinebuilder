/**
 * Fixture tests: every real page template and theme template in the repo is exported, parsed
 * with oxc-parser, checked against the real Mantine and Tabler exports, and snapshotted.
 * Templates generate random node ids on import, so every fixture goes through withStableIds.
 */
import * as Mantine from "@mantine/core";
import * as Tabler from "@tabler/icons-react";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vite-plus/test";
import { pageTemplates } from "../../../apps/client/src/features/pages/templates/index";
import { themeTemplates } from "../../templates/src/theme-templates";
import { generatePageCode } from "./page";
import { generateProjectFiles } from "./project";
import { generateThemeCode } from "./theme-code";
import { isParsedFile, syntaxErrors, withStableIds } from "./test-utils";
import { zipProject } from "./zip";
import type { MantineThemeOverride, PageNode } from "@mantinebuilder/shared/schemas";
import type { ProjectFont } from "./types";

/** Runtime (value) names of every named import in a generated file, per module. */
function importedNames(code: string): Map<string, string[]> {
  const modules = new Map<string, string[]>();
  const pattern = /import \{([^}]*)\} from "([^"]+)";/g;
  for (const match of code.matchAll(pattern)) {
    const names = (match[1] ?? "")
      .split(",")
      .map((name) => name.trim())
      .filter((name) => name.length > 0 && !name.startsWith("type "));
    modules.set(match[2] ?? "", [...(modules.get(match[2] ?? "") ?? []), ...names]);
  }
  return modules;
}

function assertKnownExports(code: string): void {
  const mantine = Mantine as unknown as Record<string, unknown>;
  const tabler = Tabler as unknown as Record<string, unknown>;
  const missing: string[] = [];
  for (const [module, names] of importedNames(code)) {
    const source =
      module === "@mantine/core" ? mantine : module === "@tabler/icons-react" ? tabler : undefined;
    if (source === undefined) {
      missing.push(`unknown module ${module}`);
      continue;
    }
    for (const name of names) {
      if (source[name] === undefined) missing.push(`${module}: ${name}`);
    }
  }
  expect(missing).toEqual([]);
}

/** Used `Name.Member` compound references must resolve on the Mantine root export. */
function assertCompoundMembers(code: string): void {
  const mantine = Mantine as unknown as Record<string, Record<string, unknown> | undefined>;
  const missing: string[] = [];
  for (const match of code.matchAll(/<([A-Z][A-Za-z]*)\.([A-Z][A-Za-z]*)/g)) {
    const [, root, member] = match;
    if (root === undefined || member === undefined) continue;
    if (mantine[root] === undefined || mantine[root][member] === undefined) {
      missing.push(`${root}.${member}`);
    }
  }
  expect(missing).toEqual([]);
}

function fontsFromThemes(): ProjectFont[] {
  const ids = new Set<string>();
  for (const template of themeTemplates) {
    const theme = (template.theme ?? {}) as MantineThemeOverride & { fontFamily?: string };
    if (typeof theme.fontFamily === "string") ids.add(theme.fontFamily);
    const headings = theme.headings as { fontFamily?: string } | undefined;
    if (typeof headings?.fontFamily === "string") ids.add(headings.fontFamily);
  }
  return [...ids].sort().map((id) => ({
    id,
    family: id
      .split(/[-_\s]+/)
      .filter((part) => part.length > 0)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" "),
  }));
}

describe.each(pageTemplates.map((template) => [template.id, template] as const))(
  "page template %s",
  (_id, template) => {
    const nodes: PageNode[] = withStableIds(template.nodes);

    it("generates code with no unknown component fallback", () => {
      const code = generatePageCode(nodes, {
        componentName: template.name,
        canvasBackground: "var(--mantine-color-body)",
      }).code;
      expect(code).not.toContain("Unknown Component");
    });

    it("parses as TSX", () => {
      const page = generatePageCode(nodes, { componentName: template.name });
      expect(syntaxErrors(page.path, page.code)).toEqual([]);
    });

    it("imports only Mantine and Tabler names that exist in the installed libraries", () => {
      const page = generatePageCode(nodes, { componentName: template.name });
      assertKnownExports(page.code);
      assertCompoundMembers(page.code);
    });

    it("reports dependencies for exactly the modules it imports", () => {
      const page = generatePageCode(nodes, { componentName: template.name });
      expect(Object.keys(page.dependencies).sort()).toEqual(
        [...importedNames(page.code).keys()].sort(),
      );
    });

    it("is deterministic", () => {
      const first = generatePageCode(nodes, { componentName: template.name });
      const second = generatePageCode(nodes, { componentName: template.name });
      expect(second).toEqual(first);
    });

    it("matches the snapshot", () => {
      expect(generatePageCode(nodes, { componentName: template.name }).code).toMatchSnapshot();
    });
  },
);

describe.each(themeTemplates.map((template) => [template.id, template] as const))(
  "theme template %s",
  (_id, template) => {
    const theme = (template.theme ?? {}) as MantineThemeOverride;

    it("parses as TypeScript and imports known Mantine names", () => {
      const file = generateThemeCode(theme);
      expect(syntaxErrors(file.path, file.code)).toEqual([]);
      assertKnownExports(file.code);
    });

    it("is deterministic and matches the snapshot", () => {
      const file = generateThemeCode(theme);
      expect(generateThemeCode(theme)).toEqual(file);
      expect(file.code).toMatchSnapshot();
    });
  },
);

describe("full project from every template", () => {
  const fonts = fontsFromThemes();
  const theme = (themeTemplates.find((template) => template.id === "nord")?.theme ??
    {}) as MantineThemeOverride;
  const project = {
    name: "Mantine Builder Showcase",
    theme: {
      ...theme,
      fontFamily: fonts[0]?.id ?? "inter",
      cornerShape: "squircle",
    } as MantineThemeOverride,
    fonts,
    pages: pageTemplates.map((template) => ({
      name: template.name,
      nodes: withStableIds(template.nodes),
    })),
  };

  it("produces the Vite project file set", () => {
    const files = generateProjectFiles(project);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        "package.json",
        "index.html",
        "vite.config.ts",
        "postcss.config.cjs",
        "tsconfig.json",
        "README.md",
        "src/main.tsx",
        "src/App.tsx",
        "src/theme.ts",
        "src/corner-shape.css",
      ]),
    );
    expect(Object.keys(files).filter((path) => path.startsWith("src/pages/"))).toHaveLength(
      pageTemplates.length,
    );
  });

  it("parses every TypeScript, TSX and CJS file and every JSON file", () => {
    const files = generateProjectFiles(project);
    const checked: string[] = [];
    for (const [path, code] of Object.entries(files)) {
      if (isParsedFile(path)) {
        expect(syntaxErrors(path, code), path).toEqual([]);
        checked.push(path);
      }
      if (path.endsWith(".json")) {
        expect(() => JSON.parse(code), path).not.toThrow();
      }
    }
    expect(checked.length).toBeGreaterThan(pageTemplates.length);
  });

  it("checks imports against the installed libraries in every page", () => {
    const files = generateProjectFiles(project);
    for (const [path, code] of Object.entries(files)) {
      if (path.startsWith("src/pages/") || path === "src/theme.ts") {
        assertKnownExports(code);
        assertCompoundMembers(code);
      }
    }
  });

  it("is deterministic and round-trips through the zip", () => {
    const files = generateProjectFiles(project);
    expect(generateProjectFiles(project)).toEqual(files);
    expect(zipProject(files)).toEqual(zipProject(generateProjectFiles(project)));
    const unzipped = unzipSync(zipProject(files));
    expect(strFromU8(unzipped["package.json"] ?? new Uint8Array())).toBe(files["package.json"]);
    expect(Object.keys(unzipped).sort()).toEqual(Object.keys(files).sort());
  });

  it("matches the project snapshot (manifest, shell and theme)", () => {
    const files = generateProjectFiles(project);
    expect({
      files: Object.keys(files),
      "package.json": files["package.json"],
      "src/App.tsx": files["src/App.tsx"],
      "src/main.tsx": files["src/main.tsx"],
      "index.html": files["index.html"],
      "postcss.config.cjs": files["postcss.config.cjs"],
      "src/theme.ts": files["src/theme.ts"],
    }).toMatchSnapshot();
  });
});
