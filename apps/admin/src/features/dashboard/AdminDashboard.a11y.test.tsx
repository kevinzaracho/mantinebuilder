import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { cleanup, renderScreen } from "../../test/render";
import { AdminDashboard } from "./AdminDashboard";

vi.mock("@/hooks/useAdminData", () => ({
  useAdminDashboard: () => ({
    isLoading: false,
    data: {
      totalUsers: 1240,
      totalProjects: 310,
      totalThemes: 512,
      totalPages: 2048,
      activeSessionsCount: 37,
      recentSignups: [
        { date: "2026-10-01", count: 4 },
        { date: "2026-10-02", count: 9 },
      ],
    },
  }),
}));

// The chart draws with canvas-like APIs jsdom does not have; the accessibility check is about the
// cards and headings around it.
vi.mock("@mantine/charts", () => ({ AreaChart: () => null }));

afterEach(async () => {
  await cleanup();
});

describe("AdminDashboard accessibility", () => {
  it("has no axe violations and no unnamed buttons", async () => {
    await renderScreen(<AdminDashboard />, { path: "/" });

    expect(document.body.textContent).toContain("Active Sessions");
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
