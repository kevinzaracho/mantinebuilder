import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vite-plus/test";
import { generateColorScale } from "@mantinebuilder/ai";
import type { MantineThemeOverride } from "@shared/schemas";
import { makeThemeContext, renderWithTheme } from "../test/theme-test-utils";
import { PaletteTools } from "./PaletteTools";

const TEAL = [
  "#e6fcf5",
  "#c3fae8",
  "#96f2d7",
  "#63e6be",
  "#38d9a9",
  "#20c997",
  "#12b886",
  "#0ca678",
  "#099268",
  "#087f5b",
];

/** Light primary on a light palette: white text fails AA, so the filled check needs a fix. */
const LOW_CONTRAST_THEME: MantineThemeOverride = {
  primaryColor: "teal",
  primaryShade: { light: 3, dark: 8 },
  colors: { teal: TEAL },
};

describe("PaletteTools", () => {
  it("summarizes the contrast checks for the active scheme", () => {
    renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    const summary = screen.getByRole("status");
    expect(summary.textContent).toMatch(/of 4 checks pass AA in light mode/);
  });

  it("names each contrast result with its ratio and an AA verdict", () => {
    renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    expect(screen.getByText("Primary button")).toBeInTheDocument();
    // White on teal 3 is well below 4.5:1, so the badge reads "AA fail".
    expect(screen.getAllByText("AA fail").length).toBeGreaterThan(0);
    expect(screen.getAllByText("AA pass").length).toBeGreaterThan(0);
  });

  it("offers a quick fix that moves the primary shade through the theme update", async () => {
    const user = userEvent.setup();
    const { context } = renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    const fixButtons = screen.getAllByRole("button", { name: /Use shade \d+/ });
    await user.click(fixButtons[0]!);

    expect(context.updateTheme).toHaveBeenCalledTimes(1);
    const patch = vi.mocked(context.updateTheme).mock.calls[0]![0] as {
      primaryShade: { light: number; dark: number };
    };
    expect(patch.primaryShade.light).toBeGreaterThan(3);
    expect(patch.primaryShade.dark).toBe(8);
    expect(await screen.findByText(/now uses shade/)).toBeInTheDocument();
  });

  it("generates a scale from a typed hex color and shows all ten shades", async () => {
    const user = userEvent.setup();
    renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    const input = screen.getByLabelText("Base color");
    await user.clear(input);
    await user.type(input, "#ff8800");

    const list = await screen.findByRole("list", { name: "Generate a palette" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(10);
    expect(items[6]).toHaveTextContent(generateColorScale("#ff8800")![6]!);
  });

  it("replaces the primary palette with the generated scale", async () => {
    const user = userEvent.setup();
    const { context } = renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    const input = screen.getByLabelText("Base color");
    await user.clear(input);
    await user.type(input, "#ff8800");
    await user.click(screen.getByRole("button", { name: "Replace teal palette" }));

    expect(context.updateTheme).toHaveBeenCalledTimes(1);
    const updater = vi.mocked(context.updateTheme).mock.calls[0]![0] as (
      prev: MantineThemeOverride,
    ) => Partial<MantineThemeOverride>;
    const patch = updater({ primaryColor: "teal", colors: { teal: TEAL } });
    expect(patch.colors?.teal).toEqual(generateColorScale("#ff8800"));
  });

  it("adds a named palette and makes it the primary color", async () => {
    const user = userEvent.setup();
    const { context } = renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    await user.click(screen.getByRole("button", { name: "Add as a new palette" }));

    const updater = vi.mocked(context.updateTheme).mock.calls[0]![0] as (
      prev: MantineThemeOverride,
    ) => Partial<MantineThemeOverride>;
    const patch = updater({ colors: { teal: TEAL } });
    expect(patch.primaryColor).toBe("brand");
    expect(patch.colors?.brand).toBeDefined();
  });

  it("rejects a color that is not hex and disables the palette actions", async () => {
    const user = userEvent.setup();
    renderWithTheme(<PaletteTools />, makeThemeContext({}, LOW_CONTRAST_THEME));

    const input = screen.getByLabelText("Base color");
    await user.clear(input);
    await user.type(input, "rebeccapurple");

    expect(screen.getByText("Use a hex color such as #228be6.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace teal palette" })).toBeDisabled();
  });

  it("disables quick fixes and palette changes for viewers", () => {
    renderWithTheme(<PaletteTools />, makeThemeContext({ readOnly: true }, LOW_CONTRAST_THEME));

    for (const button of screen.getAllByRole("button", { name: /Use shade \d+/ })) {
      expect(button).toBeDisabled();
    }
    expect(screen.getByRole("button", { name: "Add as a new palette" })).toBeDisabled();
  });
});
