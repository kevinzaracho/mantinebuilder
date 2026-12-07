/** Words that cannot be used as binding names in generated modules. */
const RESERVED_WORDS = new Set([
  "arguments",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "eval",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "Infinity",
  "instanceof",
  "interface",
  "let",
  "NaN",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "undefined",
  "var",
  "void",
  "while",
  "with",
  "yield",
]);

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/** True when `name` is a plain ASCII identifier that is not a reserved word. */
export function isBindableIdentifier(name: string): boolean {
  return IDENTIFIER.test(name) && !RESERVED_WORDS.has(name);
}

/** Splits free text into ASCII words, dropping accents and punctuation. */
export function asciiWords(input: string): string[] {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length > 0);
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function lowerFirst(word: string): string {
  return word.charAt(0).toLowerCase() + word.slice(1);
}

/**
 * Turns any text into a PascalCase component name ("my landing page" → "MyLandingPage").
 * Falls back to "Page" when nothing usable is left.
 */
export function toPascalCase(input: string, fallback = "Page"): string {
  let name = asciiWords(input).map(capitalize).join("");
  if (name === "") name = fallback;
  if (/^[0-9]/.test(name)) name = `${fallback}${name}`;
  return name;
}

/**
 * Turns any text into a camelCase binding name ("save form" → "saveForm").
 * Falls back to `fallback` when nothing usable is left.
 */
export function toCamelCase(input: string, fallback = "value"): string {
  const words = asciiWords(input);
  let name = words
    .map((word, index) => (index === 0 ? lowerFirst(word) : capitalize(word)))
    .join("");
  if (name === "") name = fallback;
  if (/^[0-9]/.test(name)) name = `${fallback}${name}`;
  return name;
}

/** Hands out unique identifiers within one generated module. */
export class NameAllocator {
  private readonly used = new Set<string>();

  constructor(reserved: Iterable<string> = []) {
    for (const name of reserved) this.used.add(name);
  }

  has(name: string): boolean {
    return this.used.has(name) || RESERVED_WORDS.has(name);
  }

  reserve(name: string): void {
    this.used.add(name);
  }

  /** Returns `base`, or `base2`, `base3`, … when taken. The result is reserved. */
  allocate(base: string): string {
    let name = base;
    let counter = 2;
    while (this.has(name)) {
      name = `${base}${counter}`;
      counter += 1;
    }
    this.used.add(name);
    return name;
  }
}
