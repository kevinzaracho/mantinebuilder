import { describe, it, expect, vi } from "vite-plus/test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderEditor } from "../test-utils";
import { NodeContextMenu, type ContextAction } from "./NodeContextMenu";

function renderMenu(overrides: Partial<Parameters<typeof NodeContextMenu>[0]> = {}) {
  const onAction = vi.fn<(action: ContextAction) => void>();
  const onClose = vi.fn<() => void>();
  renderEditor(
    <NodeContextMenu
      menu={{ nodeId: "node-1", x: 10, y: 20 }}
      canSelectParent
      readOnly={false}
      onAction={onAction}
      onClose={onClose}
      {...overrides}
    />,
  );
  return { onAction, onClose };
}

describe("NodeContextMenu on a node", () => {
  it("offers the editing actions and reports the one that was picked", async () => {
    const user = userEvent.setup();
    const { onAction } = renderMenu();

    const menu = screen.getByRole("menu");
    expect(menu).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: new RegExp("^Duplicate") }));
    expect(onAction).toHaveBeenCalledWith("duplicate");
  });

  it("wraps the node in a container of the chosen type", async () => {
    const user = userEvent.setup();
    const { onAction } = renderMenu();
    await user.click(screen.getByRole("menuitem", { name: new RegExp("^Group") }));
    expect(onAction).toHaveBeenCalledWith("wrap:Group");
  });

  it("moves the node and selects its parent", async () => {
    const user = userEvent.setup();
    const { onAction } = renderMenu();
    await user.click(screen.getByRole("menuitem", { name: new RegExp("^Move up") }));
    await user.click(screen.getByRole("menuitem", { name: new RegExp("^Select parent") }));
    expect(onAction).toHaveBeenCalledWith("moveUp");
    expect(onAction).toHaveBeenCalledWith("selectParent");
  });

  it("hides the parent action at the root", () => {
    renderMenu({ canSelectParent: false });
    expect(screen.queryByRole("menuitem", { name: new RegExp("^Select parent") })).toBeNull();
  });

  it("asks the AI about the node", async () => {
    const user = userEvent.setup();
    const { onAction } = renderMenu();
    await user.click(screen.getByRole("menuitem", { name: new RegExp("^Ask AI to change this") }));
    expect(onAction).toHaveBeenCalledWith("askAi");
  });

  it("keeps only the actions that do not change the page for viewers", () => {
    renderMenu({ readOnly: true });
    expect(screen.getByRole("menuitem", { name: new RegExp("^Copy") })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: new RegExp("^Duplicate") })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: new RegExp("^Delete") })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: new RegExp("^Paste") })).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: new RegExp("^Ask AI to change this") }),
    ).toBeNull();
  });
});

describe("NodeContextMenu on the empty canvas", () => {
  it("offers paste only", async () => {
    const user = userEvent.setup();
    const { onAction } = renderMenu({ menu: { nodeId: null, x: 0, y: 0 } });
    expect(screen.queryByRole("menuitem", { name: new RegExp("^Copy") })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: new RegExp("^Delete") })).toBeNull();
    await user.click(screen.getByRole("menuitem", { name: new RegExp("^Paste") }));
    expect(onAction).toHaveBeenCalledWith("paste");
  });

  it("explains that a viewer cannot paste here", () => {
    renderMenu({ menu: { nodeId: null, x: 0, y: 0 }, readOnly: true });
    expect(
      screen.getByText("View only: you can look and copy, but not change the page."),
    ).toBeInTheDocument();
  });
});
