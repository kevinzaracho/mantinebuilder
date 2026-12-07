import { describe, expect, it } from "vite-plus/test";
import { mantineDocsUrl } from "./docs";

describe("mantineDocsUrl", () => {
  it("links a component to its own page, in kebab case", () => {
    expect(mantineDocsUrl("Button")).toBe("https://mantine.dev/core/button/");
    expect(mantineDocsUrl("TextInput")).toBe("https://mantine.dev/core/text-input/");
    expect(mantineDocsUrl("SemiCircleProgress")).toBe(
      "https://mantine.dev/core/semi-circle-progress/",
    );
  });

  it("links compound parts to their parent component", () => {
    expect(mantineDocsUrl("MenuDropdown")).toBe("https://mantine.dev/core/menu/");
    expect(mantineDocsUrl("TabsList")).toBe("https://mantine.dev/core/tabs/");
    expect(mantineDocsUrl("CardSection")).toBe("https://mantine.dev/core/card/");
    expect(mantineDocsUrl("ButtonGroup")).toBe("https://mantine.dev/core/button/");
    expect(mantineDocsUrl("TableTr")).toBe("https://mantine.dev/core/table/");
  });

  it("does not link the Tabler icon, which is not a Mantine component", () => {
    expect(mantineDocsUrl("TablerIcon")).toBeNull();
  });
});
