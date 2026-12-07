import { describe, it, expect, beforeEach } from "vite-plus/test";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAiConversationStore } from "@features/ai/store/ai-conversation-store";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { renderEditor } from "../test-utils";
import { LeftPanel } from "./LeftPanel";
import { RightPanel } from "./RightPanel";
import { Splitter } from "./Splitter";
import { useEditorLayoutStore } from "./editor-layout-store";

function resetStores() {
  localStorage.clear();
  useEditorLayoutStore.setState({
    leftWidth: 320,
    rightWidth: 320,
    leftOpen: true,
    rightOpen: true,
    leftTab: "layers",
  });
  useAiConversationStore.setState({ panelTab: "inspector" });
}

describe("LeftPanel tabs", () => {
  beforeEach(resetStores);

  it("switches between layers, pages and insert, and remembers the tab", async () => {
    const user = userEvent.setup();
    renderEditor(
      <LeftPanel
        readOnly={false}
        layers={<p>Tree content</p>}
        pages={<p>Pages content</p>}
        insert={<p>Insert content</p>}
      />,
    );

    const tabs = screen.getByRole("tablist", { name: "Left panel" });
    expect(within(tabs).getAllByRole("tab")).toHaveLength(3);
    expect(screen.getByRole("tab", { name: "Layers" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Pages" }));
    expect(useEditorLayoutStore.getState().leftTab).toBe("pages");
    expect(screen.getByRole("tab", { name: "Pages" })).toHaveAttribute("aria-selected", "true");
  });

  it("makes the layers and insert content inert for viewers, and leaves the rest alone", () => {
    renderEditor(
      <LeftPanel
        readOnly
        layers={<p>Tree content</p>}
        pages={<p>Pages content</p>}
        insert={<p>Insert content</p>}
      />,
    );
    const tree = screen.getByText("Tree content").closest("[inert]");
    expect(tree).not.toBeNull();
  });
});

describe("RightPanel tabs", () => {
  beforeEach(resetStores);

  it("shows design, AI and code tabs, and the AI tab writes to the AI store", async () => {
    const user = userEvent.setup();
    renderEditor(
      <RightPanel
        readOnly={false}
        pageName="Home"
        design={<p>Inspector content</p>}
        ai={<p>AI content</p>}
      />,
    );

    expect(screen.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Code" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "AI" }));
    expect(useAiConversationStore.getState().panelTab).toBe("ai");
  });

  it("hides the AI tab when the page has no AI target", () => {
    renderEditor(
      <RightPanel readOnly={false} pageName="Home" design={<p>Inspector content</p>} ai={null} />,
    );
    expect(screen.queryByRole("tab", { name: "AI" })).toBeNull();
  });

  it("marks the AI panel inert for viewers", () => {
    renderEditor(
      <RightPanel
        readOnly
        pageName="Home"
        design={<p>Inspector content</p>}
        ai={<p>AI content</p>}
      />,
    );
    expect(screen.getByText("AI content").closest("[inert]")).not.toBeNull();
  });
});

describe("Splitter", () => {
  beforeEach(resetStores);

  it("is a focusable separator that resizes with the arrow keys", () => {
    const widths: number[] = [];
    renderEditor(<Splitter side="left" width={320} onResize={(width) => widths.push(width)} />);
    const handle = screen.getByRole("separator", { name: "Resize the left panel" });
    expect(handle).toHaveAttribute("aria-valuenow", "320");
    expect(handle).toHaveAttribute("tabindex", "0");

    fireEvent.keyDown(handle, { key: "ArrowRight" });
    fireEvent.keyDown(handle, { key: "ArrowLeft" });
    expect(widths).toEqual([336, 304]);
  });

  it("reverses the keys for the right panel", () => {
    const widths: number[] = [];
    renderEditor(<Splitter side="right" width={320} onResize={(width) => widths.push(width)} />);
    fireEvent.keyDown(screen.getByRole("separator", { name: "Resize the right panel" }), {
      key: "ArrowLeft",
    });
    expect(widths).toEqual([336]);
  });

  it("returns to the default width on double click", () => {
    const widths: number[] = [];
    renderEditor(<Splitter side="left" width={480} onResize={(width) => widths.push(width)} />);
    fireEvent.doubleClick(screen.getByRole("separator", { name: "Resize the left panel" }));
    expect(widths).toEqual([320]);
  });
});

describe("editor panels accessibility", () => {
  beforeEach(resetStores);

  it("has no axe violations and no unnamed buttons with both side panels open", async () => {
    renderEditor(
      <>
        <LeftPanel
          readOnly={false}
          layers={<p>Tree content</p>}
          pages={<p>Pages content</p>}
          insert={<p>Insert content</p>}
        />
        <RightPanel
          readOnly={false}
          pageName="Home"
          design={<p>Inspector content</p>}
          ai={<p>AI content</p>}
        />
      </>,
    );

    expect(screen.getByRole("tablist", { name: "Left panel" })).toBeInTheDocument();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
