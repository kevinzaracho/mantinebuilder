import { describe, expect, it } from "vite-plus/test";
import { isParsedFile, syntaxErrors } from "./test-utils";

/** The fixture tests trust syntaxErrors; these tests show it really reports broken code. */
describe("syntaxErrors (oxc-parser validation)", () => {
  it("accepts valid TSX with JSX, types and fragments", () => {
    const code = [
      'import { Box } from "@mantine/core";',
      "export function Home(): JSX.Element {",
      "  const handle = () => {};",
      '  return <><Box onClick={handle} aria-label="x">{"a"}</Box></>;',
      "}",
      "",
    ].join("\n");
    expect(syntaxErrors("src/pages/Home.tsx", code)).toEqual([]);
  });

  it("reports unbalanced JSX", () => {
    const code = "export function Home() {\n  return <Box><Text>hi</Box>;\n}\n";
    expect(syntaxErrors("src/pages/Home.tsx", code).length).toBeGreaterThan(0);
  });

  it("reports a missing closing brace", () => {
    expect(syntaxErrors("src/theme.ts", "export const theme = { a: 1;\n").length).toBeGreaterThan(
      0,
    );
  });

  it("parses CommonJS as a script (postcss.config.cjs)", () => {
    expect(syntaxErrors("postcss.config.cjs", "module.exports = { plugins: {} };\n")).toEqual([]);
    expect(syntaxErrors("postcss.config.cjs", "module.exports = {;\n").length).toBeGreaterThan(0);
  });

  it("knows which generated files are source code", () => {
    expect(isParsedFile("src/pages/Home.tsx")).toBe(true);
    expect(isParsedFile("postcss.config.cjs")).toBe(true);
    expect(isParsedFile("package.json")).toBe(false);
    expect(isParsedFile("src/corner-shape.css")).toBe(false);
  });
});
