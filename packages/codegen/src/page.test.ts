import { describe, expect, it } from "vite-plus/test";
import { generatePageCode } from "./page";
import { node, syntaxErrors } from "./test-utils";
import type { PageNode } from "@mantinebuilder/shared/schemas";
import type { PageCodeOptions } from "./types";

const gen = (nodes: PageNode[], options: Partial<PageCodeOptions> = {}) =>
  generatePageCode(nodes, { componentName: "Home", ...options });

/** Code without the import block, for compact assertions about the component body. */
const body = (nodes: PageNode[], options?: Partial<PageCodeOptions>) => {
  const code = gen(nodes, options).code;
  return code.slice(code.indexOf("export function"));
};

describe("generatePageCode: file shape", () => {
  it("names the file after the sanitized component and reports the export name", () => {
    const result = gen([], { componentName: "my landing page" });
    expect(result.path).toBe("src/pages/MyLandingPage.tsx");
    expect(result.componentName).toBe("MyLandingPage");
    expect(result.code).toContain("export function MyLandingPage() {");
  });

  it("uses the jsx extension when asked, with the same code", () => {
    const tsx = gen([node("Text", { children: "Hi" })]);
    const jsx = gen([node("Text", { children: "Hi" })], { language: "jsx" });
    expect(jsx.path).toBe("src/pages/Home.jsx");
    expect(jsx.code).toBe(tsx.code);
  });

  it("returns an empty fragment for a blank page", () => {
    expect(gen([]).code).toBe(["export function Home() {", "  return <></>;", "}", ""].join("\n"));
    expect(gen([]).dependencies).toEqual({});
  });

  it("ends with a newline and no trailing blank lines", () => {
    const code = gen([node("Text", { children: "x" })]).code;
    expect(code.endsWith("}\n")).toBe(true);
    expect(code.endsWith("\n\n")).toBe(false);
  });

  it("renames the component when it would shadow an import", () => {
    const result = gen([node("Text", { children: "x" })], { componentName: "Text" });
    expect(result.componentName).toBe("TextPage");
    expect(result.code).toContain("export function TextPage()");
  });

  it("uses one sorted import per package and only the names it needs", () => {
    const code = gen([
      node("Stack", undefined, [
        node("Title", { children: "T" }),
        node("TablerIcon", { icon: "IconMail" }),
        node("Button", { children: "B", leftSection: node("TablerIcon", { icon: "IconSend" }) }),
      ]),
    ]).code;
    const imports = code.split("\n").filter((line) => line.startsWith("import"));
    expect(imports).toEqual([
      'import { Button, Stack, Title } from "@mantine/core";',
      'import { IconMail, IconSend } from "@tabler/icons-react";',
    ]);
  });

  it("reports the npm dependencies it imports, with exact versions", () => {
    const result = gen([node("TablerIcon", { icon: "IconMail" })]);
    expect(result.dependencies).toEqual({ "@tabler/icons-react": "3.50.0" });
    expect(gen([node("Text", { children: "x" })]).dependencies).toEqual({
      "@mantine/core": "9.7.4",
    });
  });
});

describe("generatePageCode: props", () => {
  it("prints strings as attributes and sorts them by name", () => {
    const body1 = body([node("Button", { variant: "filled", size: "md", children: "Save" })]);
    expect(body1).toContain('<Button size="md" variant="filled">Save</Button>');
  });

  it("uses the shorthand for true and an expression for false", () => {
    const out = body([node("Switch", { checked: false, disabled: true, label: "Notify" })]);
    expect(out).toContain('<Switch checked={false} disabled label="Notify" />');
  });

  it("prints numbers and nested objects as expressions with stable key order", () => {
    const out = body([node("Box", { style: { marginTop: 8, color: "red" }, mt: 4 })]);
    expect(out).toContain('<Box mt={4} style={{ color: "red", marginTop: 8 }} />');
  });

  it("breaks an object that does not fit across lines", () => {
    const style = {
      backgroundImage: "linear-gradient(90deg, #ffffff 0%, #eeeeee 100%)",
      color: "#111111",
      padding: 24,
    };
    const out = body([node("Box", { style, mt: 4 })]);
    expect(out).toBe(
      [
        "export function Home() {",
        "  return (",
        "    <Box",
        "      mt={4}",
        "      style={{",
        '        backgroundImage: "linear-gradient(90deg, #ffffff 0%, #eeeeee 100%)",',
        '        color: "#111111",',
        "        padding: 24,",
        "      }}",
        "    />",
        "  );",
        "}",
        "",
      ].join("\n"),
    );
  });

  it("escapes attribute strings that contain quotes", () => {
    const out = body([node("TextInput", { label: 'Say "hi"', placeholder: "a & b" })]);
    expect(out).toContain('<TextInput label={"Say \\"hi\\""} placeholder={"a & b"} />');
  });

  it("omits undefined props and editor-only data", () => {
    const out = body([
      node("Text", {
        children: "x",
        c: undefined,
        "data-node-id": "abc",
        "data-node-type": "Text",
      }),
    ]);
    expect(out).toBe("export function Home() {\n  return <Text>x</Text>;\n}\n");
  });

  it("keeps hyphenated attribute names and spreads names that are not valid JSX", () => {
    const out = body([node("Box", { "aria-label": "menu", "a b": 1 })]);
    expect(out).toContain('<Box {...{ "a b": 1 }} aria-label="menu" />');
  });

  it("keeps null as an expression", () => {
    expect(body([node("Box", { c: null })])).toContain("<Box c={null} />");
  });
});

describe("generatePageCode: children", () => {
  it("uses the children prop as text when there are no child nodes", () => {
    expect(body([node("Title", { order: 2, children: "Hello" })])).toContain(
      "<Title order={2}>Hello</Title>",
    );
  });

  it("escapes text: markup is escaped, braces move to an expression", () => {
    expect(body([node("Text", { children: "a < b & c" })])).toContain(
      "<Text>a &lt; b &amp; c</Text>",
    );
    expect(body([node("Text", { children: "{x}" })])).toContain('<Text>{"{x}"}</Text>');
  });

  it("lets child nodes replace the children prop", () => {
    const out = body([
      node("Text", { children: "ignored" }, [node("Badge", { children: "kept" })]),
    ]);
    expect(out).not.toContain("ignored");
    expect(out).toContain("    <Text>\n      <Badge>kept</Badge>\n    </Text>");
  });

  it("skips hidden child nodes", () => {
    const out = body([
      node("Stack", undefined, [
        node("Text", { children: "shown" }),
        node("Text", { children: "hidden" }, undefined, { _hidden: true }),
      ]),
    ]);
    expect(out).toContain("shown");
    expect(out).not.toContain("hidden");
  });

  it("prints a fragment when there are several root nodes", () => {
    const out = body([node("Title", { children: "A" }), node("Text", { children: "B" })]);
    expect(out).toContain(
      "  return (\n    <>\n      <Title>A</Title>\n      <Text>B</Text>\n    </>\n  );",
    );
  });

  it("returns a single root node directly", () => {
    expect(body([node("Title", { children: "A" })])).toBe(
      "export function Home() {\n  return <Title>A</Title>;\n}\n",
    );
  });
});

describe("generatePageCode: hidden nodes, slots and icons", () => {
  it("skips hidden root nodes", () => {
    const out = body([node("Title", { children: "A" }, undefined, { _hidden: true })]);
    expect(out).toBe("export function Home() {\n  return <></>;\n}\n");
  });

  it("renders slot props as JSX elements", () => {
    const out = body([
      node("TextInput", {
        label: "Email",
        leftSection: node("TablerIcon", { icon: "IconMail", size: "1rem" }),
      }),
    ]);
    expect(out).toContain('leftSection={<IconMail color="currentColor" size="1rem" stroke={2} />}');
  });

  it("drops a slot prop whose node is hidden", () => {
    const out = body([
      node("TextInput", {
        leftSection: node("TablerIcon", { icon: "IconMail" }, undefined, { _hidden: true }),
      }),
    ]);
    expect(out).toContain("<TextInput />");
    expect(out).not.toContain("leftSection");
  });

  it("renders raw (id-less) slot values from their props", () => {
    const out = body([
      node("Button", {
        children: "Go",
        leftSection: { type: "TablerIcon", props: { icon: "IconSend" } },
      }),
    ]);
    expect(out).toContain('leftSection={<IconSend color="currentColor" size="1em" stroke={2} />}');
  });

  it("uses the renderer defaults for TablerIcon nodes", () => {
    expect(body([node("TablerIcon", { icon: "IconStar" })])).toContain(
      '<IconStar color="currentColor" size="1em" stroke={2} />',
    );
    expect(
      body([node("TablerIcon", { icon: "IconMail", size: 24, strokeWidth: 1.5, color: "red" })]),
    ).toContain('<IconMail color="red" size={24} stroke={1.5} />');
  });

  it("falls back to IconStar for icon names that are not icons", () => {
    expect(body([node("TablerIcon", { icon: "not-an-icon" })])).toContain("<IconStar");
    expect(body([node("TablerIcon", {})])).toContain("<IconStar");
  });

  it("keeps the children of an icon out of the output", () => {
    expect(
      body([node("TablerIcon", { icon: "IconMail" }, [node("Text", { children: "x" })])]),
    ).not.toContain("<Text>");
  });

  it("renders unknown component types as the renderer's alert", () => {
    const out = body([node("MysteryWidget", { children: "x" })]);
    expect(out).toContain(
      '<Alert color="red" icon={<IconAlertCircle size={16} />} title="Unknown Component">',
    );
    expect(out).toContain('Component type "MysteryWidget" is not recognized');
    const code = gen([node("MysteryWidget", {})]).code;
    expect(code).toContain('import { Alert } from "@mantine/core";');
    expect(code).toContain('import { IconAlertCircle } from "@tabler/icons-react";');
  });
});

describe("generatePageCode: event handlers", () => {
  it("emits a stub per handler name and references it", () => {
    const code = gen([node("Button", { children: "Save", onClick: "handleSave" })]).code;
    expect(code).toContain("  const handleSave = () => {};\n\n  return");
    expect(code).toContain("<Button onClick={handleSave}>Save</Button>");
  });

  it("reuses one stub for repeated names and keeps first-use order", () => {
    const code = gen([
      node("Button", { children: "A", onClick: "second" }),
      node("TextInput", { onChange: "first" }),
      node("Button", { children: "B", onClick: "second" }),
    ]).code;
    expect(code.match(/const second = /g)).toHaveLength(1);
    expect(code.indexOf("const second")).toBeLessThan(code.indexOf("const first"));
  });

  it("sanitizes handler names and avoids reserved words", () => {
    const code = gen([
      node("Button", { children: "A", onClick: "save form" }),
      node("Button", { children: "B", onClick: "delete" }),
      node("Button", { children: "C", onClick: "save-form" }),
    ]).code;
    expect(code).toContain("const saveForm = () => {};");
    expect(code).toContain("const deleteHandler = () => {};");
    expect(code).toContain("const saveForm2 = () => {};");
  });

  it("omits the prop and the stub when includeHandlers is false", () => {
    const code = gen([node("Button", { children: "Save", onClick: "handleSave" })], {
      includeHandlers: false,
    }).code;
    expect(code).not.toContain("handleSave");
    expect(code).toContain("<Button>Save</Button>");
  });

  it("drops empty handler names", () => {
    expect(body([node("Button", { children: "x", onClick: "" })])).toContain("<Button>x</Button>");
  });
});

describe("generatePageCode: fonts", () => {
  it("resolves ff ids through resolveFontFamily and keeps unknown ids", () => {
    const resolve = (id: string) =>
      id === "adlam-display" ? "'Adlam Display', display" : undefined;
    const out = body(
      [
        node("Text", { children: "a", ff: "adlam-display" }),
        node("Text", { children: "b", ff: "not-loaded" }),
      ],
      { resolveFontFamily: resolve },
    );
    expect(out).toContain("<Text ff=\"'Adlam Display', display\">a</Text>");
    expect(out).toContain('<Text ff="not-loaded">b</Text>');
  });
});

describe("generatePageCode: required props", () => {
  it("fills the renderer's required props so components do not crash", () => {
    expect(body([node("Text", {})])).toContain("<Text>Text content</Text>");
    expect(body([node("Button", {})])).toContain("<Button>Button</Button>");
    expect(body([node("Progress", {})])).toContain("<Progress value={50} />");
  });

  it("derives tab and panel values from the node id, like the renderer", () => {
    const tab: PageNode = {
      id: "abcdef12-0000-4000-8000-000000000000",
      type: "TabsTab",
      props: { children: "One" },
    };
    const out = body([
      { id: "zz", type: "Tabs", children: [{ id: "y", type: "TabsList", children: [tab] }] },
    ]);
    expect(out).toContain('<Tabs.Tab value="tab-abcdef12">One</Tabs.Tab>');
  });

  it("keeps values the user already set", () => {
    expect(body([node("Progress", { value: 0 })])).toContain("<Progress value={0} />");
  });
});

describe("generatePageCode: compound components", () => {
  it("prints compound members with their Mantine root", () => {
    const out = body([
      node("Accordion", undefined, [
        node("AccordionItem", { value: "a" }, [
          node("AccordionControl", { children: "Q" }),
          node("AccordionPanel", { children: "A" }),
        ]),
      ]),
    ]);
    expect(out).toContain('<Accordion.Item value="a">');
    expect(out).toContain("<Accordion.Control>Q</Accordion.Control>");
    expect(gen([node("Accordion", undefined, [])]).code).toContain(
      'import { Accordion } from "@mantine/core";',
    );
  });

  it("skips compound children that have no parent in the tree", () => {
    const out = body([node("MenuItem", { children: "orphan" })]);
    expect(out).toBe("export function Home() {\n  return <></>;\n}\n");
  });

  it("skips compound children whose parent is the wrong type", () => {
    const out = body([node("Stack", undefined, [node("MenuItem", { children: "orphan" })])]);
    expect(out).not.toContain("orphan");
  });

  it("keeps only the first child of ref-child components and skips them when empty", () => {
    const out = body([
      node("Tooltip", { label: "tip" }, [
        node("Button", { children: "first" }),
        node("Button", { children: "second" }),
      ]),
    ]);
    expect(out).toContain("first");
    expect(out).not.toContain("second");
    expect(body([node("Tooltip", { label: "tip" })])).toBe(
      "export function Home() {\n  return <></>;\n}\n",
    );
  });

  it("uses the Mantine 9 names for the migrated props", () => {
    const out = body([
      node("Grid", { gutter: "md" }, [node("Text", { color: "dimmed", children: "x" })]),
    ]);
    expect(out).toContain('<Grid gap="md">');
    expect(out).toContain('<Text c="dimmed">x</Text>');
    expect(out).not.toContain("gutter");
  });
});

describe("generatePageCode: layout and background", () => {
  it("wraps the page in a full-height Box with the canvas background", () => {
    const out = body([node("Title", { children: "A" })], {
      canvasBackground: "var(--mantine-color-body)",
    });
    expect(out).toContain(
      '  return (\n    <Box bg="var(--mantine-color-body)" mih="100vh">\n      <Title>A</Title>\n    </Box>\n  );',
    );
  });

  it("ignores a blank canvas background", () => {
    expect(body([node("Title", { children: "A" })], { canvasBackground: "   " })).toBe(
      "export function Home() {\n  return <Title>A</Title>;\n}\n",
    );
  });

  it("wraps long returns in parentheses", () => {
    const longText = "x".repeat(120);
    const out = body([node("Text", { children: longText })]);
    expect(out).toContain("  return (\n    <Text>\n");
  });
});

describe("generatePageCode: determinism and validity", () => {
  it("prints the same code whatever the insertion order of the props", () => {
    const a = gen([node("Box", { style: { color: "red", margin: 1 }, mt: 2, p: 3 })]).code;
    const b = gen([node("Box", { p: 3, mt: 2, style: { margin: 1, color: "red" } })]).code;
    expect(a).toBe(b);
  });

  it("produces syntactically valid TSX for a mixed tree", () => {
    const code = gen([
      node("Stack", { gap: "md" }, [
        node("Title", { order: 1, children: "Hi {there}" }),
        node("Button", {
          children: "Go",
          onClick: "go now",
          leftSection: node("TablerIcon", { icon: "IconSend" }),
        }),
        node("Tabs", undefined, [
          node("TabsList", undefined, [node("TabsTab", { children: "One" })]),
        ]),
        node("Unknown", {}),
      ]),
    ]).code;
    expect(syntaxErrors("src/pages/Home.tsx", code)).toEqual([]);
  });
});
