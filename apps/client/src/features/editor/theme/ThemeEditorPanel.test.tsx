import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vite-plus/test";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { makeThemeContext, renderWithTheme } from "./test/theme-test-utils";
import { ThemeEditorPanel } from "./ThemeEditorPanel";

// The controls read Mantine and fetch fonts. The panel's search and reset logic does not depend on
// them, so each control renders as nothing here.
vi.mock("./controls/colors/AutoContrastControl", () => ({ AutoContrastControl: () => null }));
vi.mock("./controls/colors/BlackControl", () => ({ BlackControl: () => null }));
vi.mock("./controls/colors/ColorsControl", () => ({ ColorsControl: () => null }));
vi.mock("./controls/colors/DefaultGradientControl", () => ({ DefaultGradientControl: () => null }));
vi.mock("./controls/colors/LuminanceThresholdControl", () => ({
  LuminanceThresholdControl: () => null,
}));
vi.mock("./controls/colors/PrimaryColorControl", () => ({ PrimaryColorControl: () => null }));
vi.mock("./controls/colors/PrimaryShadeControl", () => ({ PrimaryShadeControl: () => null }));
vi.mock("./controls/colors/WhiteControl", () => ({ WhiteControl: () => null }));
vi.mock("./controls/typography/FontFamilyControl", () => ({ FontFamilyControl: () => null }));
vi.mock("./controls/typography/FontFamilyMonospaceControl", () => ({
  FontFamilyMonospaceControl: () => null,
}));
vi.mock("./controls/typography/HeadingSizesControl", () => ({ HeadingSizesControl: () => null }));
vi.mock("./controls/typography/HeadingsFontFamilyControl", () => ({
  HeadingsFontFamilyControl: () => null,
}));
vi.mock("./controls/typography/HeadingsFontWeightControl", () => ({
  HeadingsFontWeightControl: () => null,
}));
vi.mock("./controls/typography/HeadingsTextWrapControl", () => ({
  HeadingsTextWrapControl: () => null,
}));
vi.mock("./controls/spacing-sizing/FontSizesControl", () => ({ FontSizesControl: () => null }));
vi.mock("./controls/spacing-sizing/LineHeightsControl", () => ({ LineHeightsControl: () => null }));
vi.mock("./controls/spacing-sizing/ScaleControl", () => ({ ScaleControl: () => null }));
vi.mock("./controls/spacing-sizing/SpacingControl", () => ({ SpacingControl: () => null }));
vi.mock("./controls/borders-shadows/CornerShapeControl", () => ({
  CornerShapeControl: () => null,
}));
vi.mock("./controls/borders-shadows/DefaultRadiusControl", () => ({
  DefaultRadiusControl: () => null,
}));
vi.mock("./controls/borders-shadows/RadiusControl", () => ({ RadiusControl: () => null }));
vi.mock("./controls/borders-shadows/ShadowsControl", () => ({ ShadowsControl: () => null }));
vi.mock("./controls/breakpoints-responsiveness/BreakpointsControl", () => ({
  BreakpointsControl: () => null,
}));
vi.mock("./controls/breakpoints-responsiveness/RespectReducedMotionControl", () => ({
  RespectReducedMotionControl: () => null,
}));
vi.mock("./controls/interaction/CursorTypeControl", () => ({ CursorTypeControl: () => null }));
vi.mock("./controls/interaction/FocusRingControl", () => ({ FocusRingControl: () => null }));
vi.mock("./controls/other-settings/FontSmoothingControl", () => ({
  FontSmoothingControl: () => null,
}));

const ALL_SECTIONS = [
  "Colors",
  "Typography",
  "Spacing & radius",
  "Shadows",
  "Breakpoints",
  "Components defaults",
  "Other",
];

/** Titles of the section headers on screen, in order. Headers are the buttons with aria-expanded. */
function sectionHeadings() {
  return screen
    .queryAllByRole("button")
    .filter((button) => button.hasAttribute("aria-expanded"))
    .map((button) => button.textContent?.trim() ?? "");
}

function renderPanel(query: string, context = makeThemeContext()) {
  const onClearSearch = vi.fn<() => void>();
  renderWithTheme(<ThemeEditorPanel query={query} onClearSearch={onClearSearch} />, context);
  return { onClearSearch };
}

describe("ThemeEditorPanel section search", () => {
  it("shows every section when the search is empty", () => {
    renderPanel("");

    expect(sectionHeadings()).toEqual(ALL_SECTIONS);
  });

  it("keeps only the sections that have a matching control", () => {
    renderPanel("shadow");

    expect(sectionHeadings()).toEqual(["Shadows"]);
  });

  it("matches the Spanish keywords and ignores accents", () => {
    renderPanel("tipografia");

    expect(sectionHeadings()).toEqual(["Typography"]);
  });

  it("requires every word of a multi-word query", () => {
    renderPanel("heading weight");

    expect(sectionHeadings()).toEqual(["Typography"]);
  });

  it("says when nothing matches and offers to clear the search", async () => {
    const user = userEvent.setup();
    const { onClearSearch } = renderPanel("zzz nothing");

    expect(screen.getByText('No settings match "zzz nothing".')).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onClearSearch).toHaveBeenCalledTimes(1);
  });
});

describe("ThemeEditorPanel reset", () => {
  it("resets a changed section to Mantine's default values", async () => {
    const user = userEvent.setup();
    const context = makeThemeContext({}, { primaryColor: "teal" });
    renderPanel("", context);

    const reset = screen.getByRole("button", { name: "Reset Colors" });
    expect(reset).toBeEnabled();
    await user.click(reset);

    expect(context.updateTheme).toHaveBeenCalledTimes(1);
    const patch = vi.mocked(context.updateTheme).mock.calls[0]![0] as { primaryColor: string };
    expect(patch.primaryColor).toBe("blue");
  });

  it("disables reset for a section that already matches the defaults", () => {
    renderPanel("", makeThemeContext());

    expect(screen.getByRole("button", { name: "Reset Colors" })).toBeDisabled();
  });

  it("hides reset for viewers", () => {
    renderPanel("", makeThemeContext({ readOnly: true }, { primaryColor: "teal" }));

    expect(screen.queryByRole("button", { name: /^Reset / })).not.toBeInTheDocument();
  });

  it("toggles a section header with aria-expanded", async () => {
    const user = userEvent.setup();
    const context = makeThemeContext({ isExpanded: () => false });
    renderPanel("", context);

    const header = screen.getByRole("button", { name: "Colors" });
    expect(header).toHaveAttribute("aria-expanded", "false");
    await user.click(header);
    expect(context.toggleSection).toHaveBeenCalledWith("colors");
  });
});

describe("ThemeEditorPanel accessibility", () => {
  it("has no axe violations and no unnamed buttons with every section shown", async () => {
    renderPanel("");

    expect(sectionHeadings()).toEqual(ALL_SECTIONS);
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
