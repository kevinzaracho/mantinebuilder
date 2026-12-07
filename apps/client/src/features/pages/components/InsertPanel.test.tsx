import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import type { PageNode } from "@shared/schemas";
import { PageNodeSchema } from "@shared/schemas";
import { InsertPanel } from "./InsertPanel";

// The test setup mocks crypto.randomUUID with non-UUID strings. Inserted nodes must pass the
// page schema, so this file hands out real RFC 4122 v4 ids.
beforeEach(() => {
  let counter = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPanel(options: { readOnly?: boolean } = {}) {
  const onInsert = vi.fn<(node: PageNode) => void>();
  render(
    <MantineProvider>
      <InsertPanel onInsert={onInsert} readOnly={options.readOnly} />
    </MantineProvider>,
  );
  return { onInsert };
}

/** Add button of one catalog row, found by the row's data attribute. */
function addButtonFor(name: string): HTMLButtonElement {
  const row = document.querySelector<HTMLElement>(`[data-insert-row="${name}"]`);
  if (!row) throw new Error(`No catalog row for ${name}`);
  return within(row).getByRole("button") as HTMLButtonElement;
}

describe("InsertPanel", () => {
  describe("components", () => {
    it("lists components grouped by category, with descriptions", () => {
      renderPanel();
      expect(
        screen.getByRole("group", { name: "insert.componentCategories.layout" }),
      ).toBeInTheDocument();
      expect(document.querySelector('[data-insert-row="Button"]')).not.toBeNull();
      expect(document.querySelector('[data-insert-row="Button"]')).toHaveTextContent(
        "A clickable action",
      );
    });

    it("filters components by search, matching names and descriptions", async () => {
      renderPanel();
      await userEvent.type(
        screen.getByRole("searchbox", { name: "insert.searchComponents" }),
        "clickable",
      );
      expect(document.querySelector('[data-insert-row="Button"]')).not.toBeNull();
      expect(document.querySelector('[data-insert-row="Stack"]')).toBeNull();
    });

    it("shows an empty message when nothing matches", async () => {
      renderPanel();
      await userEvent.type(
        screen.getByRole("searchbox", { name: "insert.searchComponents" }),
        "zzqqxx",
      );
      expect(screen.getByText("insert.noComponents")).toBeInTheDocument();
    });

    it("inserts a fresh component with its defaults", async () => {
      const { onInsert } = renderPanel();
      await userEvent.type(
        screen.getByRole("searchbox", { name: "insert.searchComponents" }),
        "button",
      );
      await userEvent.click(addButtonFor("Button"));
      expect(onInsert).toHaveBeenCalledTimes(1);
      const node = onInsert.mock.calls[0]![0];
      expect(node.type).toBe("Button");
      expect(node.props).toMatchObject({ children: "Button", variant: "filled" });
      expect(PageNodeSchema.safeParse(node).success).toBe(true);
    });
  });

  describe("sections", () => {
    it("switches to the sections tab and filters by search", async () => {
      renderPanel();
      await userEvent.click(screen.getByRole("radio", { name: "insert.tabSections" }));
      expect(screen.getByTestId("insert-sections")).toBeInTheDocument();

      await userEvent.type(
        screen.getByRole("searchbox", { name: "insert.searchSections" }),
        "pricing",
      );
      expect(document.querySelector('[data-insert-row="Pricing tiers"]')).not.toBeNull();
      expect(document.querySelector('[data-insert-row="Hero, centered"]')).toBeNull();
    });

    it("inserts a section as one valid root node labelled with its name", async () => {
      const { onInsert } = renderPanel();
      await userEvent.click(screen.getByRole("radio", { name: "insert.tabSections" }));
      await userEvent.type(
        screen.getByRole("searchbox", { name: "insert.searchSections" }),
        "hero, centered",
      );
      await userEvent.click(addButtonFor("Hero, centered"));

      expect(onInsert).toHaveBeenCalledTimes(1);
      const node = onInsert.mock.calls[0]![0];
      expect(node.meta?.label).toBe("Hero, centered");
      expect(PageNodeSchema.safeParse(node).success).toBe(true);
    });

    it("filters by category chip", async () => {
      renderPanel();
      await userEvent.click(screen.getByRole("radio", { name: "insert.tabSections" }));
      await userEvent.click(screen.getByRole("radio", { name: "insert.sectionCategories.forms" }));
      expect(document.querySelector('[data-insert-row="Contact form"]')).not.toBeNull();
      expect(document.querySelector('[data-insert-row="Hero, centered"]')).toBeNull();
    });
  });

  describe("read-only", () => {
    it("keeps the catalog visible but disables every insert button", async () => {
      const { onInsert } = renderPanel({ readOnly: true });
      expect(screen.getByRole("note")).toHaveTextContent("insert.readOnly");
      expect(addButtonFor("Button")).toBeDisabled();

      await userEvent.click(screen.getByRole("radio", { name: "insert.tabSections" }));
      const firstSection = document.querySelector<HTMLElement>("[data-insert-row]");
      expect(firstSection).not.toBeNull();
      expect(within(firstSection!).getByRole("button")).toBeDisabled();
      expect(onInsert).not.toHaveBeenCalled();
    });
  });
});
