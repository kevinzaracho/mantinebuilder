import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vite-plus/test";
import { I18nextProvider } from "react-i18next";
import { MantineProvider } from "@mantine/core";
import { makeThemeContext, themeTestI18n } from "../test/theme-test-utils";
import { ThemeEditorProvider } from "../context/ThemeEditorProvider";
import { ThemePreview } from "./ThemePreview";

function renderPreview(themeOverride = { primaryColor: "teal" }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <I18nextProvider i18n={themeTestI18n}>
      <QueryClientProvider client={queryClient}>
        <MantineProvider env="test">
          <ThemeEditorProvider value={makeThemeContext({}, themeOverride)}>
            <ThemePreview />
          </ThemeEditorProvider>
        </MantineProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

describe("ThemePreview", () => {
  it("draws light and dark panes side by side, each labelled", () => {
    renderPreview();

    const light = screen.getByRole("region", { name: "Light mode preview" });
    const dark = screen.getByRole("region", { name: "Dark mode preview" });
    expect(light).toHaveAttribute("data-mantine-color-scheme", "light");
    expect(dark).toHaveAttribute("data-mantine-color-scheme", "dark");
  });

  it("keeps the preview scheme off the page root", () => {
    renderPreview();

    // The dark pane must not flip the whole editor to dark.
    expect(document.documentElement.getAttribute("data-mantine-color-scheme")).not.toBe("dark");
  });

  it("renders the component gallery inside each pane", () => {
    renderPreview();

    const light = screen.getByRole("region", { name: "Light mode preview" });
    expect(within(light).getByText("Button")).toBeInTheDocument();
    expect(within(light).getAllByText("Filled").length).toBeGreaterThan(0);
  });

  it("switches to the real layouts and shows a single pane in light mode", async () => {
    const user = userEvent.setup();
    renderPreview();

    await user.click(screen.getByRole("radio", { name: "Real layouts" }));
    await user.click(screen.getByRole("radio", { name: "Light" }));

    expect(screen.queryByRole("region", { name: "Dark mode preview" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Build pages that match your brand" }),
    ).toBeInTheDocument();
  });
});
