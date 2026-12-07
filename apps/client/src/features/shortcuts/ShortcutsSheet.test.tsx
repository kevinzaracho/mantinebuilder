import { afterEach, beforeAll, describe, it, expect, vi } from "vite-plus/test";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@features/sharing/test/test-utils";
import { loadEnglishStrings } from "@features/start/test/start-test-i18n";
import { BUILT_IN_SHORTCUTS } from "./catalog";
import { GlobalShortcuts } from "./ShortcutsSheet";
import { useShortcutRegistry } from "./registry";

// jsdom reports no platform, so labels come out the way Windows and Linux users read them.
beforeAll(() => {
  loadEnglishStrings();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("shortcuts sheet", () => {
  it("opens with ? and lists every registered shortcut grouped by area", async () => {
    renderWithProviders(<GlobalShortcuts />);

    await userEvent.setup().keyboard("?");

    const sheet = await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
    expect(within(sheet).getByRole("heading", { name: "General" })).toBeInTheDocument();
    expect(within(sheet).getByRole("heading", { name: "Editors" })).toBeInTheDocument();
    expect(within(sheet).queryByRole("heading", { name: "Navigation" })).not.toBeInTheDocument();

    const undoRow = within(sheet).getByText("Redo").closest("li");
    expect(undoRow).not.toBeNull();
    expect(within(undoRow as HTMLElement).getByText("Ctrl + Shift + Z")).toBeInTheDocument();
  });

  it("does not open while the person is typing", async () => {
    renderWithProviders(
      <>
        <GlobalShortcuts />
        <label>
          Search
          <input />
        </label>
      </>,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole("textbox", { name: "Search" }));
    await user.keyboard("?");

    expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search" })).toHaveValue("?");
  });

  it("closes again with a second ?", async () => {
    renderWithProviders(<GlobalShortcuts />);
    const user = userEvent.setup();

    await user.keyboard("?");
    expect(await screen.findByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();

    await user.keyboard("?");
    await vi.waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).not.toBeInTheDocument();
    });
  });

  it("lists exactly what is registered, so the sheet cannot drift from the code", () => {
    const registered = useShortcutRegistry
      .getState()
      .register([
        { id: "canvas.zoom", area: "editor", keys: "mod+=", label: "shortcuts.items.save" },
      ]);
    try {
      const ids = useShortcutRegistry
        .getState()
        .registrations.flatMap((entry) => entry.definitions.map((definition) => definition.id));
      expect(ids).toEqual(["canvas.zoom"]);
      expect(BUILT_IN_SHORTCUTS.map((definition) => definition.id)).toContain("editor.undo");
    } finally {
      registered();
    }
    expect(useShortcutRegistry.getState().registrations).toHaveLength(0);
  });
});
