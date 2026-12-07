import { describe, expect, it } from "vite-plus/test";
import {
  PRINT_WIDTH,
  RawCode,
  formatValue,
  isJsxAttributeName,
  jsxTextContent,
  orderedEntries,
  plainJsxAttributeString,
  propertyKey,
  toLiteral,
} from "./literals";

describe("toLiteral", () => {
  it("prints primitives as JavaScript literals", () => {
    expect(toLiteral("md")).toBe('"md"');
    expect(toLiteral('He said "hi"\n')).toBe('"He said \\"hi\\"\\n"');
    expect(toLiteral(16 / 9)).toBe("1.7777777777777777");
    expect(toLiteral(Number.NaN)).toBe("NaN");
    expect(toLiteral(Number.POSITIVE_INFINITY)).toBe("Infinity");
    expect(toLiteral(true)).toBe("true");
    expect(toLiteral(null)).toBe("null");
  });

  it("sorts object keys and keeps array order", () => {
    expect(toLiteral({ z: 1, a: [3, 1, 2], m: { y: "b", x: "a" } })).toBe(
      '{ a: [3, 1, 2], m: { x: "a", y: "b" }, z: 1 }',
    );
  });

  it("orders breakpoint objects by breakpoint", () => {
    expect(toLiteral({ md: 3, base: 1, sm: 2 })).toBe("{ base: 1, sm: 2, md: 3 }");
  });

  it("quotes keys that are not identifiers", () => {
    expect(toLiteral({ "data-x": 1, "a b": 2 })).toBe('{ "a b": 2, "data-x": 1 }');
  });

  it("drops undefined and function entries from objects", () => {
    expect(toLiteral({ a: undefined, b: () => 1, c: 2 })).toBe("{ c: 2 }");
  });

  it("prints empty containers", () => {
    expect(toLiteral([])).toBe("[]");
    expect(toLiteral({})).toBe("{}");
  });

  it("prints raw code verbatim", () => {
    expect(toLiteral(new RawCode("handleSave"))).toBe("handleSave");
  });

  it("refuses circular data", () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(() => toLiteral(loop)).toThrow(/Circular/);
  });
});

describe("orderedEntries", () => {
  it("returns keys sorted by code point", () => {
    expect(orderedEntries({ b: 1, B: 2, a: 3 }).map(([key]) => key)).toEqual(["B", "a", "b"]);
  });
});

describe("formatValue", () => {
  it("keeps short values on one line", () => {
    expect(formatValue({ a: 1 }, 0, 10, 1)).toBe("{ a: 1 }");
  });

  it("breaks long arrays one item per line with trailing commas", () => {
    const colors = Array.from({ length: 10 }, (_, index) => `#${String(index).padStart(6, "0")}`);
    const out = formatValue(colors, 2, 20, 1);
    expect(out.split("\n")).toEqual(["[", ...colors.map((color) => `    "${color}",`), "  ]"]);
  });

  it("breaks long objects with absolute indentation", () => {
    const value = { alpha: "x".repeat(60), beta: "y".repeat(60) };
    const out = formatValue(value, 4, 12, 1);
    expect(out).toBe(
      `{\n      alpha: "${"x".repeat(60)}",\n      beta: "${"y".repeat(60)}",\n    }`,
    );
  });

  it("never breaks primitives, even when they are too long", () => {
    const long = "z".repeat(PRINT_WIDTH * 2);
    expect(formatValue(long, 0, 0)).toBe(JSON.stringify(long));
  });
});

describe("propertyKey", () => {
  it("leaves identifiers bare and quotes everything else", () => {
    expect(propertyKey("fontSize")).toBe("fontSize");
    expect(propertyKey("md-up")).toBe('"md-up"');
    expect(propertyKey("1st")).toBe('"1st"');
  });
});

describe("JSX attribute helpers", () => {
  it("accepts plain strings and rejects characters that need an expression", () => {
    expect(plainJsxAttributeString("md")).toBe('"md"');
    expect(plainJsxAttributeString("'Inter', sans-serif")).toBe("\"'Inter', sans-serif\"");
    expect(plainJsxAttributeString('say "x"')).toBeUndefined();
    expect(plainJsxAttributeString("a & b")).toBeUndefined();
    expect(plainJsxAttributeString("back\\slash")).toBeUndefined();
    expect(plainJsxAttributeString("two\nlines")).toBeUndefined();
  });

  it("accepts hyphenated names and rejects anything else", () => {
    expect(isJsxAttributeName("aria-label")).toBe(true);
    expect(isJsxAttributeName("a b")).toBe(false);
    expect(isJsxAttributeName("1x")).toBe(false);
  });
});

describe("jsxTextContent", () => {
  it("returns nothing for empty text", () => {
    expect(jsxTextContent("")).toBeUndefined();
  });

  it("escapes markup characters in plain text", () => {
    expect(jsxTextContent("a < b & c > d")).toEqual({
      kind: "text",
      text: "a &lt; b &amp; c &gt; d",
    });
  });

  it("uses an expression for braces, line breaks and edge whitespace", () => {
    expect(jsxTextContent("{x}")).toEqual({ kind: "expression", code: '"{x}"' });
    expect(jsxTextContent("two\nlines")).toEqual({ kind: "expression", code: '"two\\nlines"' });
    expect(jsxTextContent(" padded ")).toEqual({ kind: "expression", code: '" padded "' });
  });
});
