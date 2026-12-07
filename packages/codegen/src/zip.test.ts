import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vite-plus/test";
import { generateProjectFiles } from "./project";
import { zipProject, ZIP_ENTRY_DATE } from "./zip";
import { node } from "./test-utils";

const sample = {
  "package.json": '{ "name": "demo" }\n',
  "src/App.tsx": "export default function App() { return null; }\n",
  "README.md": "# Demo\n\nText with ünïcödé ✨\n",
};

describe("zipProject", () => {
  it("writes a ZIP archive (PK header)", () => {
    const zip = zipProject(sample);
    expect(zip).toBeInstanceOf(Uint8Array);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
  });

  it("round-trips every file byte for byte, including UTF-8 text", () => {
    const unzipped = unzipSync(zipProject(sample));
    expect(Object.keys(unzipped).sort()).toEqual(Object.keys(sample).sort());
    for (const [path, contents] of Object.entries(sample)) {
      expect(strFromU8(unzipped[path] ?? new Uint8Array())).toBe(contents);
    }
  });

  it("produces the same bytes for the same files, whatever the key order", () => {
    const reversed = Object.fromEntries(Object.entries(sample).reverse());
    expect(zipProject(reversed)).toEqual(zipProject(sample));
  });

  it("produces the same bytes on every run", () => {
    expect(zipProject(sample)).toEqual(zipProject(sample));
  });

  it("uses a fixed, time-zone independent entry date", () => {
    expect(ZIP_ENTRY_DATE.getFullYear()).toBe(1980);
    expect(ZIP_ENTRY_DATE.getMonth()).toBe(0);
    expect(ZIP_ENTRY_DATE.getDate()).toBe(1);
  });

  it("zips a generated project completely", () => {
    const files = generateProjectFiles({
      name: "Demo",
      theme: {},
      pages: [{ name: "Home", nodes: [node("Title", { children: "Hi" })] }],
    });
    const unzipped = unzipSync(zipProject(files));
    expect(Object.keys(unzipped).sort()).toEqual(Object.keys(files).sort());
    expect(strFromU8(unzipped["src/pages/Home.tsx"] ?? new Uint8Array())).toBe(
      files["src/pages/Home.tsx"],
    );
  });

  it("handles an empty project", () => {
    expect(unzipSync(zipProject({}))).toEqual({});
  });
});
