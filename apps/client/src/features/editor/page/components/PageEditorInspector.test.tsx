import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { PageEditorInspector } from "./PageEditorInspector";

// The children control is an autosizing Textarea, which subscribes to document.fonts. jsdom has
// no font loading API, so this file provides a minimal one.
if (document.fonts === undefined) {
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { addEventListener: () => undefined, removeEventListener: () => undefined },
  });
}

// The read-only check reads the project role through the router and the query client. The
// inspector tests only need to switch it on and off.
const access = vi.hoisted(() => ({ readOnly: false }));
vi.mock("@features/pages/components/usePageEditorReadOnly", () => ({
  usePageEditorReadOnly: () => access.readOnly,
}));

const BUTTON: PageNode = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "Button",
  props: { children: "Save", variant: "filled", p: "md", c: "red" },
};

function renderInspector(node: PageNode = BUTTON) {
  usePageEditorStore.setState({
    nodesJson: [node],
    selectedNodeId: node.id,
    outlinedNodeId: null,
  });
  return render(<Harness />);
}

/** Providers the inspector's controls expect (Mantine theme and react-query). */
function Harness() {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MantineProvider>
        <PageEditorInspector />
      </MantineProvider>
    </QueryClientProvider>
  );
}

const propRow = (name: string) => document.querySelector<HTMLElement>(`[data-prop="${name}"]`);

const currentProps = () => usePageEditorStore.getState().nodesJson[0]?.props ?? {};

describe("PageEditorInspector", () => {
  beforeEach(() => {
    access.readOnly = false;
  });

  afterEach(() => {
    usePageEditorStore.setState({ nodesJson: [], selectedNodeId: null, outlinedNodeId: null });
  });

  describe("sections and the node header", () => {
    it("shows the node, its type and a docs link to the Mantine page", () => {
      renderInspector();
      expect(screen.getByTestId("inspector-title")).toHaveTextContent("Button");
      const docs = screen.getByRole("link", { name: "inspector.docsLabel" });
      expect(docs).toHaveAttribute("href", "https://mantine.dev/core/button/");
      expect(docs).toHaveAttribute("target", "_blank");
    });

    it("groups props into sections, with the modified count on each", () => {
      renderInspector();
      expect(
        screen.getByRole("button", { name: /inspector\.sections\.content/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /inspector\.sections\.spacing/ }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /inspector\.sections\.spacing/ }),
      ).toHaveTextContent("1");
      expect(screen.getByRole("button", { name: /inspector\.sections\.colors/ })).toHaveTextContent(
        "1",
      );
    });

    it("shows the canvas settings when nothing is selected", () => {
      usePageEditorStore.setState({ nodesJson: [BUTTON], selectedNodeId: null });
      render(<Harness />);
      expect(screen.getByText("selectComponentToEdit")).toBeInTheDocument();
      expect(screen.getByText("canvas")).toBeInTheDocument();
    });
  });

  describe("search", () => {
    it("shows only the props that match, and opens their sections", async () => {
      renderInspector();
      await userEvent.type(
        screen.getByRole("searchbox", { name: "inspector.searchProps" }),
        "padding",
      );
      expect(propRow("p")).not.toBeNull();
      expect(propRow("children")).toBeNull();
      expect(propRow("c")).toBeNull();
    });

    it("says when nothing matches", async () => {
      renderInspector();
      await userEvent.type(
        screen.getByRole("searchbox", { name: "inspector.searchProps" }),
        "zzqqxx",
      );
      expect(screen.getByText("inspector.noMatches")).toBeInTheDocument();
    });
  });

  describe("modified only", () => {
    it("hides props that are not set on the node", async () => {
      renderInspector();
      await userEvent.click(screen.getByRole("switch", { name: "inspector.modifiedOnly" }));
      expect(propRow("children")).not.toBeNull();
      expect(propRow("variant")).not.toBeNull();
      expect(propRow("p")).not.toBeNull();
      expect(propRow("c")).not.toBeNull();
      expect(propRow("fz")).toBeNull();
      expect(propRow("m")).toBeNull();
    });

    it("shows a dot and the reset button only on modified props", () => {
      renderInspector();
      expect(propRow("p")?.dataset.modified).toBe("true");
      expect(propRow("m")?.dataset.modified).toBe("false");
      expect(
        within(propRow("p")!).getByRole("button", { name: "inspector.resetProp" }),
      ).toBeInTheDocument();
      expect(
        within(propRow("m")!).queryByRole("button", { name: "inspector.resetProp" }),
      ).toBeNull();
    });
  });

  describe("reset", () => {
    it("removes the prop from the node, back to its default", async () => {
      renderInspector();
      await userEvent.click(
        within(propRow("p")!).getByRole("button", { name: "inspector.resetProp" }),
      );
      expect(currentProps()).not.toHaveProperty("p", "md");
      expect(currentProps().p).toBeUndefined();
      expect(currentProps().variant).toBe("filled");
    });
  });

  describe("breakpoints", () => {
    it("explains where values apply and marks base-only props", async () => {
      renderInspector();
      await userEvent.click(screen.getByRole("radio", { name: "md" }));
      expect(screen.getByRole("note")).toHaveTextContent("inspector.breakpointHint");

      // Spacing takes breakpoints, so it shows where its value comes from.
      expect(within(propRow("p")!).getByText("inspector.inheritedFrom")).toBeInTheDocument();
      // Children is text and takes no breakpoints, so the control is disabled at md.
      const fieldset = propRow("children")!.querySelector("fieldset");
      expect(fieldset).toHaveProperty("disabled", true);
      expect(within(propRow("children")!).getByText("inspector.baseOnly")).toBeInTheDocument();
    });

    it("returns to base without disabling anything", async () => {
      renderInspector();
      await userEvent.click(screen.getByRole("radio", { name: "md" }));
      await userEvent.click(screen.getByRole("radio", { name: "inspector.base" }));
      expect(screen.queryByText("inspector.baseOnly")).toBeNull();
      expect(propRow("children")!.querySelector("fieldset")).toHaveProperty("disabled", false);
    });
  });

  describe("read-only", () => {
    it("keeps the values visible, disables the controls, and hides the options menu", () => {
      access.readOnly = true;
      renderInspector();
      expect(screen.getByTestId("inspector-view-only")).toHaveTextContent("inspector.viewOnly");
      const fieldset = screen.getByTestId("inspector-props");
      expect(fieldset).toHaveProperty("disabled", true);
      expect(within(fieldset).getByDisplayValue("Save")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "options" })).toBeNull();
      expect(screen.queryByRole("button", { name: "inspector.resetProp" })).toBeNull();
    });

    it("still allows searching and filtering while read-only", async () => {
      access.readOnly = true;
      renderInspector();
      fireEvent.click(screen.getByRole("switch", { name: "inspector.modifiedOnly" }));
      expect(propRow("p")).not.toBeNull();
      expect(propRow("fz")).toBeNull();
    });
  });
});
