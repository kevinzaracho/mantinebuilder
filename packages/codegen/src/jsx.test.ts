import { describe, expect, it } from "vite-plus/test";
import { JsxElement, inlineElement, renderElement, type JsxAttribute } from "./jsx";

const text = (value: string) => ({ kind: "text" as const, text: value });

const attr = (name: string, value: unknown): JsxAttribute => ({ kind: "literal", name, value });

describe("inlineElement", () => {
  it("prints a self-closing element", () => {
    expect(inlineElement(new JsxElement("Button", [attr("size", "md")], []))).toBe(
      '<Button size={"md"} />',
    );
  });

  it("prints text children inline", () => {
    expect(inlineElement(new JsxElement("Text", [], [text("Hello")]))).toBe("<Text>Hello</Text>");
  });

  it("prints fragments", () => {
    expect(inlineElement(new JsxElement("", [], []))).toBe("<></>");
    expect(inlineElement(new JsxElement("", [], [text("x")]))).toBe("<>x</>");
  });

  it("returns undefined when a child element needs its own lines", () => {
    const child = new JsxElement("Text", [], []);
    expect(inlineElement(new JsxElement("Stack", [], [child]))).toBeUndefined();
  });
});

describe("renderElement", () => {
  it("keeps short elements on one line", () => {
    expect(renderElement(new JsxElement("Text", [], [text("Hi")]), 2)).toBe("  <Text>Hi</Text>");
  });

  it("breaks attributes one per line when the tag is wider than 100 columns", () => {
    const element = new JsxElement(
      "TextInput",
      [
        attr("label", "Email address for the account that receives invoices"),
        attr("placeholder", "name@company.example.com for billing questions"),
        { kind: "flag", name: "required" },
      ],
      [],
    );
    const out = renderElement(element, 0);
    expect(out).toBe(
      [
        "<TextInput",
        '  label={"Email address for the account that receives invoices"}',
        '  placeholder={"name@company.example.com for billing questions"}',
        "  required",
        "/>",
      ].join("\n"),
    );
  });

  it("indents children two spaces and breaks long text onto its own line", () => {
    const longText = "Lorem ipsum dolor sit amet ".repeat(4).trimEnd();
    const stack = new JsxElement(
      "Stack",
      [attr("gap", "md")],
      [new JsxElement("Text", [], [text(longText)])],
    );
    const out = renderElement(new JsxElement("Container", [], [stack]), 0);
    expect(out.split("\n")).toEqual([
      "<Container>",
      '  <Stack gap={"md"}>',
      "    <Text>",
      `      ${longText}`,
      "    </Text>",
      "  </Stack>",
      "</Container>",
    ]);
  });

  it("prints element attributes inline when they fit", () => {
    const icon = new JsxElement("IconMail", [attr("size", 16)], []);
    const input = new JsxElement(
      "TextInput",
      [{ kind: "element", name: "leftSection", element: icon }],
      [],
    );
    expect(renderElement(input, 0)).toBe("<TextInput leftSection={<IconMail size={16} />} />");
  });

  it("prints a long element attribute on its own lines inside braces", () => {
    const icon = new JsxElement(
      "IconVeryLongNameForTesting",
      [attr("color", "a".repeat(60)), attr("size", "b".repeat(30))],
      [],
    );
    const input = new JsxElement(
      "TextInput",
      [{ kind: "element", name: "leftSection", element: icon }],
      [],
    );
    const out = renderElement(input, 0).split("\n");
    expect(out[1]).toBe("  leftSection={");
    expect(out[out.length - 2]).toBe("  }");
  });

  it("uses a fragment for several roots", () => {
    const out = renderElement(
      new JsxElement("", [], [new JsxElement("Text", [], []), new JsxElement("Title", [], [])]),
      4,
    );
    expect(out).toBe(["    <>", "      <Text />", "      <Title />", "    </>"].join("\n"));
  });

  it("prints expression children inline when they fit", () => {
    const element = new JsxElement(
      "Title",
      [attr("order", 1)],
      [{ kind: "expression", code: "count" }],
    );
    expect(inlineElement(element)).toBe("<Title order={1}>{count}</Title>");
  });
});
