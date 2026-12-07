import { afterEach, beforeAll, beforeEach, describe, it, expect, vi } from "vite-plus/test";
import { cleanup, screen } from "@testing-library/react";
import {
  installFakeApi,
  renderWithProviders,
  type FakeApiRoute,
} from "@features/sharing/test/test-utils";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { loadEnglishStrings } from "../test/start-test-i18n";
import { StartHome } from "./StartHome";

vi.mock("@lib/storage", () => ({
  useQueryLocalProjects: () => ({ data: [], isPending: false, isFetching: false }),
  useQueryLocalPages: () => ({ data: [], isPending: false }),
  useQueryLocalPage: () => ({ data: null, isPending: false }),
  useQueryLocalCurrentTheme: () => ({ data: null, isPending: false }),
  useQueryLocalThemes: () => ({ data: [], isPending: false }),
  useQueryLocalProject: () => ({ data: null, isPending: false }),
  useMutationUpdateLocalProject: () => ({ mutate: vi.fn<() => void>() }),
  useMutationDeleteLocalProject: () => ({ mutate: vi.fn<() => void>() }),
  localProjects: {},
  localPages: {},
  localThemes: {},
}));

vi.mock("@features/ai/components/AiCreateProject", () => ({
  openCreateProjectWithAi: vi.fn<() => void>(),
  AiCreateProjectButton: () => null,
}));

beforeAll(() => {
  loadEnglishStrings();
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const AUTHENTICATED: FakeApiRoute = {
  method: "GET",
  path: /^\/auth\/check$/,
  handle: () => ({ body: { ok: true } }),
};

const NO_INVITATIONS: FakeApiRoute = {
  method: "GET",
  path: /^\/invitations$/,
  handle: () => ({ body: [] }),
};

function projectsWith(rows: unknown[]): FakeApiRoute {
  return { method: "GET", path: /^\/projects\/list$/, handle: () => ({ body: rows }) };
}

const PROJECT_ROWS = [
  {
    id: "p1",
    name: "Storefront",
    yourRole: "owner",
    role: "owner",
    updatedAt: new Date().toISOString(),
    currentTheme: null,
    memberCount: 1,
    members: [],
  },
  {
    id: "p2",
    name: "Blog",
    yourRole: "editor",
    role: "editor",
    updatedAt: new Date().toISOString(),
    currentTheme: null,
    memberCount: 2,
    members: [],
  },
];

describe("StartHome accessibility", () => {
  it("has no axe violations and no unnamed buttons with an empty account", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, projectsWith([])]);
    renderWithProviders(<StartHome />);

    expect(await screen.findByRole("heading", { name: "No projects yet" })).toBeInTheDocument();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });

  it("has no axe violations and no unnamed buttons with projects listed", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, projectsWith(PROJECT_ROWS)]);
    renderWithProviders(<StartHome />);

    expect(await screen.findByRole("link", { name: "Storefront" })).toBeInTheDocument();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
