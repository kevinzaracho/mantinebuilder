import { describe, expect, it } from "vite-plus/test";
import {
  NameAllocator,
  asciiWords,
  isBindableIdentifier,
  toCamelCase,
  toPascalCase,
} from "./identifiers";

describe("asciiWords", () => {
  it("drops accents and punctuation", () => {
    expect(asciiWords("Página de inicio!")).toEqual(["Pagina", "de", "inicio"]);
  });

  it("returns no words for empty or symbol-only text", () => {
    expect(asciiWords("")).toEqual([]);
    expect(asciiWords("--- ###")).toEqual([]);
  });
});

describe("toPascalCase", () => {
  it.each([
    ["my landing page", "MyLandingPage"],
    ["Página inicio", "PaginaInicio"],
    ["HTML page", "HTMLPage"],
    ["contact-us", "ContactUs"],
  ])("turns %j into %s", (input, expected) => {
    expect(toPascalCase(input)).toBe(expected);
  });

  it("falls back to Page when nothing usable is left", () => {
    expect(toPascalCase("")).toBe("Page");
    expect(toPascalCase("!!!")).toBe("Page");
  });

  it("prefixes names that start with a digit", () => {
    expect(toPascalCase("2024 report")).toBe("Page2024Report");
  });

  it("always yields a bindable identifier", () => {
    for (const input of ["", "1", "class", "a b c", "ünïcödé", "$$$"]) {
      expect(isBindableIdentifier(toPascalCase(input))).toBe(true);
    }
  });
});

describe("toCamelCase", () => {
  it.each([
    ["save form", "saveForm"],
    ["handleSave", "handleSave"],
    ["Save", "save"],
    ["save-form", "saveForm"],
  ])("turns %j into %s", (input, expected) => {
    expect(toCamelCase(input)).toBe(expected);
  });

  it("uses the fallback for empty input and prefixes leading digits", () => {
    expect(toCamelCase("", "color")).toBe("color");
    expect(toCamelCase("1st", "color")).toBe("color1st");
  });
});

describe("isBindableIdentifier", () => {
  it("rejects reserved words and invalid names", () => {
    expect(isBindableIdentifier("class")).toBe(false);
    expect(isBindableIdentifier("undefined")).toBe(false);
    expect(isBindableIdentifier("1abc")).toBe(false);
    expect(isBindableIdentifier("a-b")).toBe(false);
  });

  it("accepts PascalCase words that are reserved only in lowercase", () => {
    expect(isBindableIdentifier("Class")).toBe(true);
    expect(isBindableIdentifier("handleSave")).toBe(true);
  });
});

describe("NameAllocator", () => {
  it("returns the base name first, then numbered variants", () => {
    const names = new NameAllocator();
    expect(names.allocate("Button")).toBe("Button");
    expect(names.allocate("Button")).toBe("Button2");
    expect(names.allocate("Button")).toBe("Button3");
  });

  it("treats reserved names and reserved initial names as taken", () => {
    const names = new NameAllocator(["App"]);
    expect(names.has("App")).toBe(true);
    expect(names.allocate("App")).toBe("App2");
    expect(names.allocate("delete")).toBe("delete2");
  });
});
