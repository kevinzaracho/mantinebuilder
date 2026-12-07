import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_THEME_SERIALIZABLE } from "@shared/constants";
import type { PageNode } from "@shared/schemas";
import {
  buildProjectFiles,
  buildProjectZip,
  projectArchiveName,
  slugify,
  toStackblitzProject,
  type ProjectSnapshot,
} from "./project";

const nodes: PageNode[] = [
  { id: "00000000-0000-4000-8000-000000000001", type: "Button", props: { children: "Go" } },
];

const snapshot: ProjectSnapshot = {
  name: "Café Demo",
  themeName: "Brand",
  theme: { primaryColor: "violet" },
  pages: [
    { id: "p1", name: "Home", nodes, settings: { canvas: { backgroundColor: "#f0f0f0" } } },
    { id: "p2", name: "About us", nodes, settings: null },
  ],
  fonts: [],
};

async function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe("buildProjectFiles", () => {
  it("builds the theme, every page and the app scaffolding", () => {
    const files = buildProjectFiles(snapshot);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        "package.json",
        "index.html",
        "src/App.tsx",
        "src/main.tsx",
        "src/theme.ts",
        "src/pages/Home.tsx",
        "src/pages/AboutUs.tsx",
      ]),
    );
    expect(files["src/theme.ts"]).toContain("primaryColor");
    expect(files["src/pages/Home.tsx"]).toContain("#f0f0f0");
    expect(JSON.parse(files["package.json"] ?? "{}").name).toBe("cafe-demo");
  });
});

describe("buildProjectFiles theme", () => {
  it("leaves out theme values that equal Mantine's defaults", () => {
    const fullTheme = {
      ...JSON.parse(JSON.stringify(DEFAULT_THEME_SERIALIZABLE)),
      primaryColor: "grape",
    };
    const files = buildProjectFiles({ ...snapshot, theme: fullTheme });

    expect(files["src/theme.ts"]).toContain('primaryColor: "grape"');
    expect(files["src/theme.ts"]?.split("\n").length).toBeLessThan(12);
  });
});

describe("buildProjectZip", () => {
  it("makes a non-empty zip that starts with the PK signature and lists the files", async () => {
    const files = buildProjectFiles(snapshot);
    const blob = buildProjectZip(files);
    expect(blob.type).toBe("application/zip");
    expect(blob.size).toBeGreaterThan(0);

    const bytes = await readBytes(blob);
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x50, 0x4b]);
    // Entry names are stored plain in the zip, so the file list can be checked without unzipping.
    const text = new TextDecoder("latin1").decode(bytes);
    for (const path of Object.keys(files)) expect(text).toContain(path);
  });
});

describe("names", () => {
  it("slugifies project names for the archive", () => {
    expect(slugify("Café Demo!")).toBe("cafe-demo");
    expect(slugify("???")).toBe("mantinebuilder-app");
    expect(projectArchiveName("My app")).toBe("my-app.zip");
  });

  it("describes the StackBlitz project with the node template", () => {
    const project = toStackblitzProject("My app", "Exported", { "a.txt": "x" });
    expect(project).toEqual({
      title: "My app",
      description: "Exported",
      template: "node",
      files: { "a.txt": "x" },
    });
  });
});
