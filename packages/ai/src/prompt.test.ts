import { describe, expect, it } from "vite-plus/test";
import { buildSystemPrompt } from "./prompt";
import { fixtureCatalog, sampleTheme } from "./testing/fixtures";

describe("buildSystemPrompt", () => {
  it("produces the same bytes for the same inputs (cache friendly)", () => {
    const options = { catalog: fixtureCatalog(), mode: "page" as const, locale: "en" as const };
    expect(buildSystemPrompt(options)).toBe(
      buildSystemPrompt({ ...options, catalog: fixtureCatalog() }),
    );
  });

  it("matches the snapshot for a page in English", () => {
    const prompt = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" });
    expect(prompt).toMatchSnapshot();
  });

  it("explains the page model, the tools and the design rules", () => {
    const prompt = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" });
    expect(prompt).toContain("## The page model");
    expect(prompt).toContain("slot prop");
    expect(prompt).toContain("get_component_docs");
    expect(prompt).toContain("Never lorem ipsum");
    expect(prompt).toContain("Answer in the language of the user's latest message");
  });

  it("makes the user's language win over the interface language", () => {
    const english = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" });
    const spanish = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "es" });
    expect(english).toContain("which is only a default");
    expect(spanish).toContain("solo un valor por defecto");
  });

  it("keeps the reasoning summary from describing the instructions", () => {
    const prompt = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" });
    expect(prompt).toContain("Never say that the system or the instructions tell you");
    expect(prompt).not.toMatch(/instructs me/i);
  });

  it("embeds the component index", () => {
    const prompt = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" });
    expect(prompt).toContain("- Button (Inputs): children, leftSection:slot");
  });

  it("uses rioplatense Spanish for the es locale", () => {
    const prompt = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "es" });
    expect(prompt).toContain("voseo rioplatense (vos, tenés, podés)");
    expect(prompt).not.toContain("The interface is in English");
  });

  it("describes the theme mode differently", () => {
    const page = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "page", locale: "en" });
    const theme = buildSystemPrompt({ catalog: fixtureCatalog(), mode: "theme", locale: "en" });
    expect(theme).toContain("You are editing the project theme, not a page.");
    expect(page).toContain("You are editing one page.");
    expect(theme).not.toBe(page);
  });

  it("summarizes the project theme when one is given", () => {
    const prompt = buildSystemPrompt({
      catalog: fixtureCatalog(),
      mode: "page",
      locale: "en",
      theme: sampleTheme({
        primaryColor: "brand",
        primaryShade: 7,
        fontFamily: "Inter",
        headings: { fontFamily: "Lora" },
        colors: { brand: [], accent: [] },
      }),
    });
    expect(prompt).toContain("## Project theme (summary)");
    expect(prompt).toContain("- primaryColor: brand");
    expect(prompt).toContain("- headings font: Lora");
    expect(prompt).toContain("- palettes: accent, brand");
  });

  it("says when the theme has no custom values", () => {
    const prompt = buildSystemPrompt({
      catalog: fixtureCatalog(),
      mode: "page",
      locale: "en",
      theme: sampleTheme({}),
    });
    expect(prompt).toContain("(no custom theme values)");
  });
});
