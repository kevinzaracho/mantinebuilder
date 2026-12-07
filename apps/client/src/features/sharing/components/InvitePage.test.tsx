import { afterEach, describe, it, expect, vi } from "vite-plus/test";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router";
import type { InvitationPreview } from "@shared/types/sharing";
import { installFakeApi, renderWithProviders, type FakeApiRoute } from "../test/test-utils";
import { InvitePage } from "./InvitePage";

const PENDING: InvitationPreview = {
  status: "pending",
  projectName: "Storefront",
  inviter: { name: "ana", avatarUrl: null },
  role: "editor",
  email: "luis@example.com",
};

function sessionAs(email: string | null): FakeApiRoute {
  return email === null
    ? {
        method: "GET",
        path: /^\/auth\/session$/,
        handle: () => ({ status: 401, body: { error: true, message: "Not authenticated" } }),
      }
    : {
        method: "GET",
        path: /^\/auth\/session$/,
        handle: () => ({ body: { email, username: "someone", locale: "en" } }),
      };
}

function previewRoute(preview: InvitationPreview | null): FakeApiRoute {
  return {
    method: "GET",
    path: /^\/invitations\/(tok123)$/,
    handle: () =>
      preview === null
        ? { status: 404, body: { error: true, message: "Invitation not found" } }
        : { body: preview },
  };
}

const ROUTES = (
  <>
    <Route path="/invite/:token" element={<InvitePage />} />
    <Route path="/project/:projectId" element={<div>Project page stub</div>} />
    <Route path="/" element={<div>Start page stub</div>} />
  </>
);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("InvitePage", () => {
  it("offers sign-in with a way back to this invitation when signed out", async () => {
    installFakeApi([sessionAs(null), previewRoute(PENDING)]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/invite/tok123" });

    expect(await screen.findByText("Storefront", { exact: false })).toBeInTheDocument();
    expect(
      screen.getByText("Sign in or create an account with luis@example.com to accept."),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Sign in or create account" });
    expect(link.getAttribute("href")).toContain("?redirect=%2Finvite%2Ftok123");
    expect(screen.queryByRole("button", { name: "Accept invitation" })).not.toBeInTheDocument();
  });

  it("accepts for the matching signed-in account and opens the project", async () => {
    const { calls } = installFakeApi([
      sessionAs("Luis@Example.com"),
      previewRoute(PENDING),
      {
        method: "POST",
        path: /^\/invitations\/(tok123)\/accept$/,
        handle: () => ({ body: { projectId: "p1", role: "editor" } }),
      },
    ]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/invite/tok123" });

    await user().click(await screen.findByRole("button", { name: "Accept invitation" }));

    expect(await screen.findByText("Project page stub")).toBeInTheDocument();
    expect(calls.find((call) => call.method === "POST")?.path).toBe("/invitations/tok123/accept");
  });

  it("declines without joining the project", async () => {
    const { calls } = installFakeApi([
      sessionAs("luis@example.com"),
      previewRoute(PENDING),
      {
        method: "POST",
        path: /^\/invitations\/(tok123)\/decline$/,
        handle: () => ({ body: { success: true } }),
      },
    ]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/invite/tok123" });

    await user().click(await screen.findByRole("button", { name: "Decline" }));

    expect(await screen.findByText("Invitation declined")).toBeInTheDocument();
    expect(calls.some((call) => call.path.endsWith("/accept"))).toBe(false);
  });

  it("explains a wrong account and does not offer to accept", async () => {
    installFakeApi([sessionAs("maria@example.com"), previewRoute(PENDING)]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/invite/tok123" });

    expect(await screen.findByText("Wrong account")).toBeInTheDocument();
    expect(
      screen.getByText(
        "This invitation was sent to luis@example.com, but you are signed in as maria@example.com.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out and switch account" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept invitation" })).not.toBeInTheDocument();
  });

  it("says an expired invitation has expired", async () => {
    installFakeApi([
      sessionAs("luis@example.com"),
      previewRoute({ ...PENDING, status: "expired" }),
    ]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/invite/tok123" });

    expect(await screen.findByText("This invitation expired")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept invitation" })).not.toBeInTheDocument();
  });

  it("says when the link does not match any invitation", async () => {
    installFakeApi([sessionAs(null), previewRoute(null)]);
    renderWithProviders(null, { routes: ROUTES, initialPath: "/invite/tok123" });

    expect(await screen.findByText("Invitation not found")).toBeInTheDocument();
  });
});

function user() {
  return userEvent.setup();
}
