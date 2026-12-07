/** Maximum line width for generated code (Prettier-compatible default is 80; we use 100). */
export const PRINT_WIDTH = 100;

/** Breakpoint keys in the order Mantine documents them. */
const BREAKPOINT_ORDER = ["base", "xs", "sm", "md", "lg", "xl"];

const JS_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Source code that is emitted verbatim (for example a reference to an imported icon or a
 * handler stub). Never produced from user data.
 */
export class RawCode {
  readonly code: string;

  constructor(code: string) {
    this.code = code;
  }
}

/** True for values that can appear in generated props (functions and symbols cannot). */
export function isPrintable(value: unknown): boolean {
  return value !== undefined && typeof value !== "function" && typeof value !== "symbol";
}

/** Object key as written in an object literal: bare when it is an identifier, quoted otherwise. */
export function propertyKey(key: string): string {
  return JS_IDENTIFIER.test(key) ? key : JSON.stringify(key);
}

/**
 * Own enumerable entries of a plain object, in stable order: breakpoint objects keep the
 * breakpoint order, everything else is sorted by key. Entries that cannot be printed are dropped.
 */
export function orderedEntries(record: Record<string, unknown>): [string, unknown][] {
  const entries: [string, unknown][] = Object.keys(record)
    .filter((key) => isPrintable(record[key]))
    .map((key) => [key, record[key]]);
  const onlyBreakpoints =
    entries.length > 0 && entries.every(([key]) => BREAKPOINT_ORDER.includes(key));
  if (onlyBreakpoints) {
    return entries.sort((a, b) => BREAKPOINT_ORDER.indexOf(a[0]) - BREAKPOINT_ORDER.indexOf(b[0]));
  }
  return entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof RawCode)
  );
}

/** Single-line JavaScript literal for a JSON-like value. */
export function toLiteral(value: unknown): string {
  return printInline(value, []);
}

function printInline(value: unknown, stack: object[]): string {
  if (value instanceof RawCode) return value.code;
  if (value === null) return "null";
  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "number":
      if (Number.isNaN(value)) return "NaN";
      if (value === Number.POSITIVE_INFINITY) return "Infinity";
      if (value === Number.NEGATIVE_INFINITY) return "-Infinity";
      return String(value);
    case "boolean":
      return value ? "true" : "false";
    case "object":
      break;
    default:
      return "undefined";
  }
  const object = value as object;
  if (stack.includes(object)) {
    throw new Error("Circular reference in page data cannot be exported");
  }
  stack.push(object);
  try {
    if (Array.isArray(object)) {
      if (object.length === 0) return "[]";
      return `[${object.map((item) => printInline(item, stack)).join(", ")}]`;
    }
    const entries = orderedEntries(object as Record<string, unknown>);
    if (entries.length === 0) return "{}";
    const body = entries.map(([key, item]) => `${propertyKey(key)}: ${printInline(item, stack)}`);
    return `{ ${body.join(", ")} }`;
  } finally {
    stack.pop();
  }
}

/**
 * Formats a value for an expression position that starts at `column` on a line indented by
 * `indent`. Objects and arrays break one entry per line when they do not fit. `trailing` is
 * the number of characters that follow the value on the same line (for example `}` or `,`).
 * Continuation lines carry absolute indentation.
 */
export function formatValue(value: unknown, indent: number, column: number, trailing = 0): string {
  const inline = toLiteral(value);
  if (column + inline.length + trailing <= PRINT_WIDTH || !isBreakable(value)) {
    return inline;
  }
  const pad = " ".repeat(indent);
  const inner = " ".repeat(indent + 2);
  if (Array.isArray(value)) {
    const items = value.map((item) => `${inner}${formatValue(item, indent + 2, indent + 2, 1)},`);
    return `[\n${items.join("\n")}\n${pad}]`;
  }
  const record = value as Record<string, unknown>;
  const lines = orderedEntries(record).map(([key, item]) => {
    const head = `${propertyKey(key)}: `;
    return `${inner}${head}${formatValue(item, indent + 2, indent + 2 + head.length, 1)},`;
  });
  return `{\n${lines.join("\n")}\n${pad}}`;
}

function isBreakable(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (isPlainRecord(value)) return orderedEntries(value).length > 0;
  return false;
}

/** Characters that cannot live in a plain `name="..."` JSX attribute. */
const UNSAFE_ATTRIBUTE_CHARS = /["&\\\x00-\x1f\x7f]/;

/** `"value"` for a JSX attribute when the string needs no escaping, otherwise undefined. */
export function plainJsxAttributeString(value: string): string | undefined {
  if (UNSAFE_ATTRIBUTE_CHARS.test(value)) return undefined;
  return `"${value}"`;
}

/** JSX attribute names may contain hyphens (`aria-label`) but nothing else special. */
export function isJsxAttributeName(name: string): boolean {
  return /^[A-Za-z_$][A-Za-z0-9_$-]*$/.test(name);
}

/** Text that JSX would trim or misread stays in a JS string expression. */
const EXPRESSION_TEXT = /[{}\r\n\t\v\f]|^\s|\s$/;

/**
 * JSX text content for a string. Returns the raw text with `&`, `<` and `>` escaped, or a
 * `{"..."}` expression when the text has braces, line breaks or edge whitespace.
 * Returns undefined for the empty string (it renders nothing).
 */
export function jsxTextContent(
  value: string,
): { kind: "text"; text: string } | { kind: "expression"; code: string } | undefined {
  if (value === "") return undefined;
  if (EXPRESSION_TEXT.test(value)) {
    return { kind: "expression", code: JSON.stringify(value) };
  }
  const text = value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return { kind: "text", text };
}
