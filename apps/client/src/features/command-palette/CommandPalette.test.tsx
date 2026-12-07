import { afterEach, beforeAll, beforeEach, describe, it, expect, vi } from "vite-plus/test";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { spotlight } from "@mantine/spotlight";
import { Route } from "react-router";
import {
  installFakeApi,
  renderWithProviders,
  type FakeApiRoute,
} from "@features/sharing/test/test-utils";
import { loadEnglishStrings } from "@features/start/test/start-test-i18n";
import { AppLayer } from "@components/layout/AppLayer";

const localState = vi.hoisted(() => ({
  projects: [] as Array<{ id: string; name: string; updatedAt: string; isLocal: true }>,
}));

vi.mock("@lib/storage", () => ({
  useQueryLocalProjects: () => ({ data: localState.projects, isPending: false }),
  useQueryLocalPages: () => ({ data: [], isPending: false }),
  useQueryLocalThemes: () => ({ data: [], isPending: false }),
  localProjects: {},
  localPages: {},
  localThemes: {},
}));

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

const PROJECTS: FakeApiRoute = {
  method: "GET",
  path: /^\/projects\/list$/,
  handle: () => ({
    body: [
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
        memberCount: 1,
        members: [],
      },
    ],
  }),
};

const NO_INVITATIONS: FakeApiRoute = {
  method: "GET",
  path: /^\/invitations$/,
  handle: () => ({ body: [] }),
};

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
  // The spotlight store outlives the rendered palette; the next test starts with it closed.
  spotlight.close();
});

const ROUTES = (
  <>
    <Route
      path="/"
      element={
        <>
          <AppLayer />
          <div>Start stub</div>
        </>
      }
    />
    <Route path="/project/:projectId" element={<div>Project stub</div>} />
  </>
);

async function openPalette() {
  const user = userEvent.setup();
  // Mod+K is Ctrl+K outside macOS, which is what the test environment reports.
  await user.keyboard("{Control>}k{/Control}");
  const input = await screen.findByRole("textbox", { name: "Command palette" });
  return { user, input };
}

describe("CommandPalette", () => {
  it("opens with Mod+K, finds a project by name and opens it", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, PROJECTS]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/" });

    const { user, input } = await openPalette();
    await user.type(input, "blog");

    const result = await screen.findByRole("button", { name: /Blog/ });
    await user.click(result);

    expect(await screen.findByText("Project stub")).toBeInTheDocument();
  });

  it("narrows the actions as the person types, and says when nothing matches", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, PROJECTS]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/" });

    const { user, input } = await openPalette();
    await user.type(input, "qqqqzz");

    expect(await screen.findByText("Nothing found. Try another word.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Storefront/ })).not.toBeInTheDocument();
  });

  it("runs an action from the results: keyboard shortcuts open their sheet", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, PROJECTS]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/" });

    const { user, input } = await openPalette();
    await user.type(input, "keyboard");
    // The query is highlighted inside the label, so the name is matched on its distinctive word.
    await user.click(await screen.findByRole("button", { name: /Keyboard/ }));

    const sheet = await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
    expect(within(sheet).getByText("Open the command palette")).toBeInTheDocument();
  });

  it("offers Ask AI to signed-in people only", async () => {
    installFakeApi([SIGNED_OUT, NO_INVITATIONS]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/" });

    const { user, input } = await openPalette();
    await user.type(input, "ask");

    expect(await screen.findByText("Nothing found. Try another word.")).toBeInTheDocument();
  });

  it("leaves Mod+K to Monaco while Monaco has focus", async () => {
    installFakeApi([AUTHENTICATED, NO_INVITATIONS, PROJECTS]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/" });

    // Monaco renders its own textarea inside a .monaco-editor element.
    const editor = document.createElement("div");
    editor.className = "monaco-editor";
    const textarea = document.createElement("textarea");
    editor.append(textarea);
    document.body.append(editor);
    textarea.focus();

    await userEvent.setup().keyboard("{Control>}k{/Control}");
    expect(screen.queryByRole("textbox", { name: "Command palette" })).not.toBeInTheDocument();

    editor.remove();
  });
});
