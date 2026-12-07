import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vite-plus/test";
import { makeThemeContext, renderWithTheme } from "../test/theme-test-utils";
import { ThemeIoModal } from "./ThemeIoModal";

function openModal(context = makeThemeContext({}, { primaryColor: "teal" })) {
  const onClose = vi.fn<() => void>();
  renderWithTheme(<ThemeIoModal opened onClose={onClose} />, context);
  return { onClose, context };
}

describe("ThemeIoModal export", () => {
  it("exports the current theme as JSON", () => {
    openModal();

    const json = screen.getByRole("textbox", { name: "JSON" });
    expect((json as HTMLTextAreaElement).value).toContain('"primaryColor": "teal"');
    expect(json).toHaveAttribute("readonly");
  });

  it("switches to CSS variables that Mantine can read", async () => {
    const user = userEvent.setup();
    openModal();

    await user.click(screen.getByRole("radio", { name: "CSS variables" }));

    const css = screen.getByRole("textbox", { name: "CSS variables" });
    expect((css as HTMLTextAreaElement).value).toContain(
      "--mantine-primary-color-filled: var(--mantine-color-teal-",
    );
    expect((css as HTMLTextAreaElement).value).toContain(':root[data-mantine-color-scheme="dark"]');
  });
});

describe("ThemeIoModal import", () => {
  async function openImport() {
    const user = userEvent.setup();
    const result = openModal();
    await user.click(screen.getByRole("tab", { name: "Import" }));
    return { ...result, user, input: screen.getByRole("textbox", { name: "Theme JSON" }) };
  }

  it("rejects text that is not JSON and keeps replace disabled", async () => {
    const { input, user, context } = await openImport();

    fireEvent.change(input, { target: { value: "{ not json" } });
    await user.click(screen.getByRole("button", { name: "Check theme" }));

    expect(await screen.findByText("This text is not valid JSON.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace theme" })).toBeDisabled();
    expect(context.replaceTheme).not.toHaveBeenCalled();
  });

  it("lists each schema problem with its path", async () => {
    const { input, user } = await openImport();

    fireEvent.change(input, { target: { value: JSON.stringify({ primaryShade: 12 }) } });
    await user.click(screen.getByRole("button", { name: "Check theme" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("This JSON is not a valid theme.")).toBeInTheDocument();
    expect(within(alert).getByText(/primaryShade/)).toBeInTheDocument();
  });

  it("replaces the theme with a valid import and closes the dialog", async () => {
    const { input, user, context, onClose } = await openImport();

    fireEvent.change(input, { target: { value: JSON.stringify({ primaryColor: "grape" }) } });
    await user.click(screen.getByRole("button", { name: "Check theme" }));
    expect(await screen.findByText(/Valid theme/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Replace theme" }));

    expect(context.replaceTheme).toHaveBeenCalledTimes(1);
    expect(vi.mocked(context.replaceTheme).mock.calls[0]![0].primaryColor).toBe("grape");
    expect(onClose).toHaveBeenCalled();
  });

  it("does not allow importing for viewers", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn<() => void>();
    renderWithTheme(
      <ThemeIoModal opened onClose={onClose} />,
      makeThemeContext({ readOnly: true }),
    );
    await user.click(screen.getByRole("tab", { name: "Import" }));

    expect(screen.getByRole("textbox", { name: "Theme JSON" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Check theme" })).toBeDisabled();
    expect(screen.getByText("Only owners and editors can import a theme.")).toBeInTheDocument();
  });
});
