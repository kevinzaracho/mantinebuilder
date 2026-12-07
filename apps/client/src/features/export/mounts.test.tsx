import { Menu, MenuDropdown, MenuTarget } from "@mantine/core";
import { fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ExportTarget } from "./types";
import { renderWithProviders } from "./test-utils";

const mocks = vi.hoisted(() => ({
  openExportDialog: vi.fn<(target: ExportTarget) => void>(),
}));

vi.mock("./openExportDialog", () => ({ openExportDialog: mocks.openExportDialog }));

import { ExportHotkey } from "./ExportHotkey";
import { ExportMenuItem } from "./ExportMenuItem";

beforeEach(() => {
  mocks.openExportDialog.mockReset();
});

describe("ExportHotkey", () => {
  it("opens the export dialog on Mod+E for the editor it is mounted in", () => {
    renderWithProviders(
      <ExportHotkey kind="page" projectId="project-1" pageId="page-1" isLocalProject={false} />,
    );

    fireEvent.keyDown(document.body, { key: "e", code: "KeyE", ctrlKey: true });

    expect(mocks.openExportDialog).toHaveBeenCalledWith({
      projectId: "project-1",
      isLocalProject: false,
      pageId: "page-1",
      themeId: undefined,
      initialTab: "page",
    });
  });

  it("opens on the theme tab from the theme editor, also while typing in a field", () => {
    renderWithProviders(
      <>
        <ExportHotkey kind="theme" projectId="project-1" themeId="theme-1" isLocalProject />
        <input aria-label="Field" />
      </>,
    );

    fireEvent.keyDown(screen.getByLabelText("Field"), { key: "e", code: "KeyE", ctrlKey: true });

    expect(mocks.openExportDialog).toHaveBeenCalledWith(
      expect.objectContaining({ initialTab: "theme", themeId: "theme-1", isLocalProject: true }),
    );
  });

  it("ignores E without the modifier", () => {
    renderWithProviders(<ExportHotkey kind="page" projectId="project-1" />);

    fireEvent.keyDown(document.body, { key: "e", code: "KeyE" });

    expect(mocks.openExportDialog).not.toHaveBeenCalled();
  });
});

function renderMenu(item: ReactNode) {
  return renderWithProviders(
    <Menu opened>
      <MenuTarget>
        <button type="button">Menu</button>
      </MenuTarget>
      <MenuDropdown>{item}</MenuDropdown>
    </Menu>,
  );
}

describe("ExportMenuItem", () => {
  it("opens the export dialog for the project from the project menu", () => {
    renderMenu(<ExportMenuItem kind="project" projectId="project-1" isLocalProject />);

    fireEvent.click(screen.getByRole("menuitem", { name: "Export code" }));

    expect(mocks.openExportDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-1",
        isLocalProject: true,
        initialTab: "project",
      }),
    );
  });

  it("shows the shortcut only where the hotkey is mounted", () => {
    const { unmount } = renderMenu(<ExportMenuItem kind="page" projectId="p" pageId="x" />);
    expect(screen.getByRole("menuitem")).toHaveTextContent(/Ctrl\+E|⌘E/);
    unmount();

    renderMenu(<ExportMenuItem kind="project" projectId="p" />);
    expect(screen.getByRole("menuitem")).not.toHaveTextContent(/Ctrl\+E|⌘E/);
  });
});
