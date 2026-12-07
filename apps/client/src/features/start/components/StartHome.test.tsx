import { afterEach, beforeAll, beforeEach, describe, it, expect, vi } from "vite-plus/test";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  installFakeApi,
  renderWithProviders,
  type FakeApiRoute,
} from "@features/sharing/test/test-utils";
import { loadEnglishStrings } from "../test/start-test-i18n";
import { StartHome } from "./StartHome";

// Local projects live in IndexedDB; the start page only needs their list, so it is faked here.
const localState = vi.hoisted(() => ({
  projects: [] as Array<{ id: string; name: string; updatedAt: string; isLocal: true }>,
}));

vi.mock("@lib/storage", () => ({
  useQueryLocalProjects: () => ({ data: localState.projects, isPending: false, isFetching: false }),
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

// The AI modal needs the router, which the shared test wrapper mounts beside (not around) modals.
// The composer's contract is the call: it opens the flow with the text the person wrote.
const aiMocks = vi.hoisted(() => ({ openCreateProjectWithAi: vi.fn<(prompt?: string) => void>() }));

vi.mock("@features/ai/components/AiCreateProject", () => ({
  openCreateProjectWithAi: aiMocks.openCreateProjectWithAi,
  AiCreateProjectButton: () => null,
}));

const HOUR = 60 * 60 * 1000;
const NOW = Date.now();

const AUTHENTICATED: FakeApiRoute = {
  method: "GET",
  path: /^\/auth\/check$/,
  handle: () => ({ body: { ok: true } }),
};

const SIGNED_OUT: FakeApiRoute = {
  method: "GET",
  path: /^\/auth\/check$/,
  handle: () => ({ status: 401, body: { error: true, message: "Not authenticated" } }),
};

const NO_INVITATIONS: FakeApiRoute = {
  method: "GET",
  path: /^\/invitations$/,
  handle: () => ({ body: [] }),
};

function projectRow(id: string, name: string, role: "owner" | "editor", hoursAgo: number) {
  return {
    id,
    name,
    yourRole: role,
    role,
    updatedAt: new Date(NOW - hoursAgo * HOUR).toISOString(),
    currentTheme: null,
    memberCount: 1,
    members: [],
  };
}

function projectsRoute(rows: unknown[]): FakeApiRoute {
  return {
    method: "GET",
    path: /^\/projects\/list$/,
    handle: () => ({ body: rows }),
  };
}

beforeAll(() => {
  loadEnglishStrings();
});

beforeEach(() => {
  localState.projects = [];
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function user() {
  return userEvent.setup();
}

describe("StartHome", () => {
  it("lists the signed-in person's projects as cards with their role and last update", async () => {
    installFakeApi([
      AUTHENTICATED,
      NO_INVITATIONS,
      projectsRoute([
        projectRow("p1", "Storefront", "owner", 2),
        projectRow("p2", "Blog", "editor", 26),
      ]),
    ]);
    renderWithProviders(<StartHome />);

    expect(await screen.findByRole("link", { name: "Storefront" })).toHaveAttribute(
      "href",
      "/project/p1",
    );
    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/project/p2");

    const storefront = screen.getByRole("article", { name: "Storefront" });
    expect(within(storefront).getByText("Owner")).toBeInTheDocument();
    expect(within(storefront).getByText("2 hours ago")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Blog" })).getByText("Editor")).toBeVisible();
  });

  it("explains an empty account and offers the next steps", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, projectsRoute([])]);
    renderWithProviders(<StartHome />);

    expect(await screen.findByRole("heading", { name: "No projects yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create project" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See templates" })).toHaveAttribute(
      "href",
      "#templates",
    );
    expect(
      screen.getByText("A project holds your theme, pages and components.", { exact: false }),
    ).toBeInTheDocument();
  });

  it("says when the list cannot load and retries", async () => {
    let calls = 0;
    installFakeApi([
      AUTHENTICATED,
      NO_INVITATIONS,
      {
        method: "GET",
        path: /^\/projects\/list$/,
        handle: () => {
          calls += 1;
          return calls === 1
            ? { status: 500, body: { error: true, message: "boom" } }
            : { body: [projectRow("p1", "Storefront", "owner", 1)] };
        },
      },
    ]);
    renderWithProviders(<StartHome />);

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't load your projects.");
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Storefront" })).toBeInTheDocument();
  });

  it("shows the local-data notice once to a guest, and keeps it dismissed", async () => {
    window.localStorage.setItem("mantinebuilder:guest-mode", "true");
    localState.projects = [
      { id: "l1", name: "Draft", updatedAt: new Date(NOW - HOUR).toISOString(), isLocal: true },
    ];
    installFakeApi([SIGNED_OUT, NO_INVITATIONS]);

    const { unmount } = renderWithProviders(<StartHome />);
    const notice = await screen.findByRole("region", { name: "Hey, you're not signed in" });
    expect(within(notice).getByText("Local data only")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Draft" })).toHaveAttribute(
      "href",
      "/project/l1?local=true",
    );

    await user().click(within(notice).getByRole("button", { name: "Dismiss this notice" }));
    expect(screen.queryByText("Local data only")).not.toBeInTheDocument();

    unmount();
    renderWithProviders(<StartHome />);
    expect(await screen.findByRole("link", { name: "Draft" })).toBeInTheDocument();
    expect(screen.queryByText("Local data only")).not.toBeInTheDocument();
  });

  it("opens the AI project flow with the prompt the person wrote", async () => {
    installFakeApi([
      AUTHENTICATED,
      NO_INVITATIONS,
      projectsRoute([projectRow("p1", "Storefront", "owner", 1)]),
    ]);
    renderWithProviders(<StartHome />);

    const composer = await screen.findByRole("textbox", {
      name: "Describe what you want to build",
    });
    await user().type(composer, "A pricing page for a coffee subscription");
    await user().click(screen.getByRole("button", { name: "Create with AI" }));

    expect(aiMocks.openCreateProjectWithAi).toHaveBeenCalledWith(
      "A pricing page for a coffee subscription",
    );
    expect(composer).toHaveValue("");
  });

  it("fills the prompt from a suggestion chip without starting anything", async () => {
    installFakeApi([
      AUTHENTICATED,
      NO_INVITATIONS,
      projectsRoute([projectRow("p1", "Storefront", "owner", 1)]),
    ]);
    renderWithProviders(<StartHome />);

    const suggestions = await screen.findByRole("list", { name: "Suggestions" });
    const [first] = within(suggestions).getAllByRole("button");
    await user().click(first);

    expect(screen.getByRole("textbox", { name: "Describe what you want to build" })).toHaveValue(
      "Create a dashboard showing monthly revenue, active users, and a recent activity table.",
    );
  });

  it("asks a guest to sign in for AI and still offers templates", async () => {
    installFakeApi([SIGNED_OUT, NO_INVITATIONS]);
    renderWithProviders(<StartHome />);

    expect(
      await screen.findByRole("link", { name: "Sign in to create with AI" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Describe what you want to build" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Start from a template" })).toBeInTheDocument();
  });
});
