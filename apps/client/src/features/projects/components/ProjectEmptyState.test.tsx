import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installFakeApi, renderWithProviders } from "@features/sharing/test/test-utils";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { loadEnglishStrings } from "@features/start/test/start-test-i18n";
import { ProjectEmptyState } from "./ProjectEmptyState";

vi.mock("@lib/storage", () => ({
  useQueryLocalPages: () => ({ data: [], isPending: false }),
}));

vi.mock("@features/pages/components/openModalCreatePage", () => ({
  openModalCreatePage: vi.fn<() => void>(),
}));

const PAGES = [
  { id: "pg1", name: "About", updatedAt: "2026-10-10T10:00:00.000Z" },
  { id: "pg2", name: "Pricing", updatedAt: "2026-10-12T10:00:00.000Z" },
];

beforeAll(() => {
  loadEnglishStrings();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ProjectEmptyState", () => {
  it("offers to make an existing page the home page, one button per page", async () => {
    const { calls } = installFakeApi([
      {
        method: "GET",
        path: /^\/pages\/list$/,
        handle: () => ({ body: PAGES }),
      },
      {
        method: "PUT",
        path: /^\/projects\/set-home$/,
        handle: () => ({ body: { homePageId: "pg2" } }),
      },
    ]);
    renderWithProviders(<ProjectEmptyState projectId="p1" isLocal={false} />);

    expect(
      await screen.findByRole("button", { name: 'Set "Pricing" as the home page' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: 'Set "About" as the home page' }),
    ).toBeInTheDocument();

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: 'Set "Pricing" as the home page' }));

    expect(calls.some((call) => call.path === "/projects/set-home")).toBe(true);
  });

  it("still offers a new page when the project has no pages", async () => {
    installFakeApi([{ method: "GET", path: /^\/pages\/list$/, handle: () => ({ body: [] }) }]);
    renderWithProviders(<ProjectEmptyState projectId="p1" isLocal={false} />);

    expect(
      await screen.findByRole("heading", { name: "This project has no home page yet" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /as the home page/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New page" })).toBeInTheDocument();
  });

  it("has no axe violations and no unnamed buttons with pages to choose from", async () => {
    installFakeApi([{ method: "GET", path: /^\/pages\/list$/, handle: () => ({ body: PAGES }) }]);
    renderWithProviders(<ProjectEmptyState projectId="p1" isLocal={false} />);

    await screen.findByRole("button", { name: 'Set "About" as the home page' });
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
