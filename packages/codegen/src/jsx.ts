import { PRINT_WIDTH, formatValue, toLiteral } from "./literals";

/**
 * JSX tree used by the page generator. Printing is a separate step so the same tree can be
 * printed inline (inside an attribute or a return) or broken across lines.
 */
export type JsxChild = JsxElement | JsxText | JsxExpression;

export interface JsxText {
  readonly kind: "text";
  /** Already escaped JSX text (no leading/trailing whitespace, no braces). */
  readonly text: string;
}

export interface JsxExpression {
  readonly kind: "expression";
  /** Printed as `{code}`. Single line by construction. */
  readonly code: string;
}

export type JsxAttribute =
  | { readonly kind: "flag"; readonly name: string }
  | { readonly kind: "string"; readonly name: string; readonly quoted: string }
  | { readonly kind: "literal"; readonly name: string; readonly value: unknown }
  | { readonly kind: "element"; readonly name: string; readonly element: JsxElement }
  | { readonly kind: "spread"; readonly value: unknown };

/** An element. An empty tag is a fragment (`<>…</>`). */
export class JsxElement {
  readonly tag: string;
  readonly attributes: readonly JsxAttribute[];
  readonly children: readonly JsxChild[];

  constructor(tag: string, attributes: readonly JsxAttribute[], children: readonly JsxChild[]) {
    this.tag = tag;
    this.attributes = attributes;
    this.children = children;
  }
}

function inlineAttribute(attribute: JsxAttribute): string | undefined {
  switch (attribute.kind) {
    case "flag":
      return attribute.name;
    case "string":
      return `${attribute.name}=${attribute.quoted}`;
    case "literal":
      return `${attribute.name}={${toLiteral(attribute.value)}}`;
    case "spread":
      return `{...${toLiteral(attribute.value)}}`;
    case "element": {
      const inline = inlineElement(attribute.element);
      return inline === undefined ? undefined : `${attribute.name}={${inline}}`;
    }
  }
}

function inlineChildren(children: readonly JsxChild[]): string | undefined {
  let out = "";
  for (const child of children) {
    if (child instanceof JsxElement) return undefined;
    out += child.kind === "text" ? child.text : `{${child.code}}`;
  }
  return out;
}

/** Single-line form of an element, or undefined when it needs line breaks. */
export function inlineElement(element: JsxElement): string | undefined {
  const attributes: string[] = [];
  for (const attribute of element.attributes) {
    const inline = inlineAttribute(attribute);
    if (inline === undefined) return undefined;
    attributes.push(inline);
  }
  const children = inlineChildren(element.children);
  if (children === undefined) return undefined;
  const attributeText = attributes.map((attribute) => ` ${attribute}`).join("");
  if (element.children.length === 0) {
    return element.tag === "" ? "<></>" : `<${element.tag}${attributeText} />`;
  }
  return `<${element.tag}${attributeText}>${children}</${element.tag}>`;
}

function attributeLines(attribute: JsxAttribute, indent: number): string {
  const pad = " ".repeat(indent);
  switch (attribute.kind) {
    case "flag":
      return attribute.name;
    case "string":
      return `${attribute.name}=${attribute.quoted}`;
    case "spread": {
      const prefix = "{...";
      return `${prefix}${formatValue(attribute.value, indent, indent + prefix.length, 1)}}`;
    }
    case "literal": {
      const prefix = `${attribute.name}={`;
      return `${prefix}${formatValue(attribute.value, indent, indent + prefix.length, 1)}}`;
    }
    case "element": {
      const inline = inlineElement(attribute.element);
      const inlineLine = inline === undefined ? undefined : `${attribute.name}={${inline}}`;
      if (inlineLine !== undefined && indent + inlineLine.length <= PRINT_WIDTH) return inlineLine;
      return `${attribute.name}={\n${renderElement(attribute.element, indent + 2)}\n${pad}}`;
    }
  }
}

/**
 * Prints an element starting at `indent` columns. Elements that fit on one line stay on one
 * line. Otherwise the opening tag breaks one attribute per line and children go on their own
 * lines, indented by two spaces.
 */
export function renderElement(element: JsxElement, indent: number): string {
  const pad = " ".repeat(indent);
  const inline = inlineElement(element);
  if (inline !== undefined && indent + inline.length <= PRINT_WIDTH) {
    return `${pad}${inline}`;
  }

  const hasChildren = element.children.length > 0;
  const closer = hasChildren ? ">" : " />";
  const inlineAttributes = element.attributes.map(inlineAttribute);
  const singleOpen = inlineAttributes.every((attribute) => attribute !== undefined)
    ? `<${element.tag}${inlineAttributes.map((attribute) => ` ${attribute}`).join("")}`
    : undefined;

  const lines: string[] = [];
  if (singleOpen !== undefined && indent + singleOpen.length + closer.length <= PRINT_WIDTH) {
    lines.push(`${pad}${singleOpen}${closer}`);
  } else {
    lines.push(`${pad}<${element.tag}`);
    for (const attribute of element.attributes) {
      lines.push(`${pad}  ${attributeLines(attribute, indent + 2)}`);
    }
    lines.push(`${pad}${hasChildren ? ">" : "/>"}`);
  }

  if (hasChildren) {
    for (const child of element.children) {
      if (child instanceof JsxElement) {
        lines.push(renderElement(child, indent + 2));
      } else if (child.kind === "text") {
        lines.push(`${pad}  ${child.text}`);
      } else {
        lines.push(`${pad}  {${child.code}}`);
      }
    }
    lines.push(`${pad}</${element.tag}>`);
  }
  return lines.join("\n");
}
