import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vite-plus/test";
import { makeThemeContext, renderWithTheme } from "../test/theme-test-utils";
import { PresetsGallery } from "./PresetsGallery";

describe("PresetsGallery", () => {
  it("shows every preset with its translated description", () => {
    renderWithTheme(<PresetsGallery />);

    expect(screen.getByRole("heading", { name: "Nord" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dracula" })).toBeInTheDocument();
    expect(
      screen.getByText("Arctic blues and soft greys, calm and uncluttered."),
    ).toBeInTheDocument();
  });

  it("filters the presets by category", async () => {
    const user = userEvent.setup();
    renderWithTheme(<PresetsGallery />);

    await user.click(screen.getByRole("radio", { name: "Classic" }));

    expect(screen.getByRole("heading", { name: "Gruvbox" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nord" })).not.toBeInTheDocument();
  });

  it("applies a preset only after confirmation, as one replace of the theme", async () => {
    const user = userEvent.setup();
    const { context } = renderWithTheme(<PresetsGallery />);

    await user.click(screen.getByRole("button", { name: "Apply preset Nord" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Apply Nord?")).toBeInTheDocument();
    expect(context.replaceTheme).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(context.replaceTheme).toHaveBeenCalledTimes(1));
    const applied = vi.mocked(context.replaceTheme).mock.calls[0]![0];
    expect(applied.primaryColor).toBe("cyan");
    // The preset is merged over Mantine's defaults, so the theme is complete.
    expect(applied.fontSizes).toBeDefined();
  });

  it("leaves the theme alone when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    const { context } = renderWithTheme(<PresetsGallery />);

    await user.click(screen.getByRole("button", { name: "Apply preset Nord" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(context.replaceTheme).not.toHaveBeenCalled();
  });

  it("disables applying presets for viewers", () => {
    renderWithTheme(<PresetsGallery />, makeThemeContext({ readOnly: true }));

    expect(screen.getByRole("button", { name: "Apply preset Nord" })).toBeDisabled();
  });
});
