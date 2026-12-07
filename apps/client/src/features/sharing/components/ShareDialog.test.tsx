import { afterEach, describe, it, expect, vi } from "vite-plus/test";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ProjectMembersResponse } from "@shared/types/sharing";
import { installFakeApi, renderWithProviders, type FakeApiRoute } from "../test/test-utils";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { ShareDialog } from "./ShareDialog";

const SESSION_OWNER = { email: "ana@example.com", username: "ana", locale: "en" };

const MEMBERS: ProjectMembersResponse = {
  members: [
    {
      userId: "u1",
      username: "ana",
      email: "ana@example.com",
      avatarUrl: null,
      role: "owner",
      joinedAt: "2026-10-01T10:00:00.000Z",
    },
    {
      userId: "u2",
      username: "luis",
      email: "luis@example.com",
      avatarUrl: null,
      role: "editor",
      joinedAt: "2026-10-02T10:00:00.000Z",
    },
    {
      userId: "u3",
      username: "maria",
      email: "maria@example.com",
      avatarUrl: null,
      role: "viewer",
      joinedAt: "2026-10-03T10:00:00.000Z",
    },
  ],
  invitations: [
    {
      id: "i1",
      email: "sofia@example.com",
      role: "viewer",
      status: "pending",
      invitedBy: "ana",
      createdAt: "2026-10-20T10:00:00.000Z",
      expiresAt: "2026-11-03T10:00:00.000Z",
      canManage: true,
    },
    {
      id: "i2",
      email: "bruno@example.com",
      role: "editor",
      status: "expired",
      invitedBy: "luis",
      createdAt: "2026-09-01T10:00:00.000Z",
      expiresAt: "2026-09-15T10:00:00.000Z",
      canManage: false,
    },
  ],
};

/** The same response with the invitations an editor is allowed to see (the owner's are hidden). */
function withInvitations(
  base: ProjectMembersResponse,
  invitations: ProjectMembersResponse["invitations"],
) {
  return { ...base, invitations };
}

function membersRoutes(members: ProjectMembersResponse): FakeApiRoute[] {
  return [
    {
      method: "GET",
      path: /^\/auth\/session$/,
      handle: () => ({ body: SESSION_OWNER }),
    },
    {
      method: "GET",
      path: /^\/projects\/(p1)\/members$/,
      handle: () => ({ body: members }),
    },
  ];
}

const user = () => userEvent.setup();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ShareDialog as owner", () => {
  it("lists members with roles, marks the caller, and shows pending invitations", async () => {
    installFakeApi(membersRoutes(MEMBERS));
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );

    expect(await screen.findByText("luis")).toBeInTheDocument();
    expect(screen.getByText("maria")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Role for luis" })).toBeInTheDocument();
    expect(screen.getByText("sofia@example.com")).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("turns typed addresses into chips and invites them with the chosen role", async () => {
    const { calls } = installFakeApi([
      ...membersRoutes(MEMBERS),
      {
        method: "POST",
        path: /^\/projects\/p1\/invitations$/,
        handle: ({ body }) => ({
          body: {
            invited: [
              {
                id: "i3",
                email: (body as { emails: string[] }).emails[0],
                role: "viewer",
                expiresAt: "2026-11-11T10:00:00.000Z",
              },
            ],
            skipped: [],
          },
        }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );
    await screen.findByText("luis");

    const input = screen.getByLabelText("Email addresses");
    await user().type(input, "Nuevo@Example.com{Enter}");

    expect(await screen.findByText("nuevo@example.com")).toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Invite" }));

    expect(await screen.findByText("Invitation sent.")).toBeInTheDocument();
    const post = calls.find((call) => call.method === "POST");
    expect(post).toEqual({
      method: "POST",
      path: "/projects/p1/invitations",
      body: { emails: ["nuevo@example.com"], role: "viewer" },
    });
    await waitFor(() => expect(screen.queryByText("nuevo@example.com")).not.toBeInTheDocument());
  });

  it("keeps an invalid address in the input, explains it, and sends nothing", async () => {
    const { calls } = installFakeApi(membersRoutes(MEMBERS));
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );
    await screen.findByText("luis");

    await user().type(screen.getByLabelText("Email addresses"), "not-an-email{Enter}");

    expect(
      await screen.findByText("These are not valid email addresses: not-an-email"),
    ).toBeInTheDocument();
    await user().click(screen.getByRole("button", { name: "Invite" }));
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("changes a member's role from the role select", async () => {
    const { calls } = installFakeApi([
      ...membersRoutes(MEMBERS),
      {
        method: "PATCH",
        path: /^\/projects\/p1\/members\/(u2)$/,
        handle: ({ body }) => ({ body: { userId: "u2", role: (body as { role: string }).role } }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );
    await screen.findByText("luis");

    await user().click(screen.getByRole("combobox", { name: "Role for luis" }));
    await user().click(await screen.findByRole("option", { name: "Viewer" }));

    expect(await screen.findByText("Role updated.")).toBeInTheDocument();
    expect(calls.find((call) => call.method === "PATCH")).toEqual({
      method: "PATCH",
      path: "/projects/p1/members/u2",
      body: { role: "viewer" },
    });
  });

  it("removes a member after confirmation", async () => {
    const { calls } = installFakeApi([
      ...membersRoutes(MEMBERS),
      {
        method: "DELETE",
        path: /^\/projects\/p1\/members\/(u3)$/,
        handle: () => ({ status: 204 }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );
    await screen.findByText("maria");

    await user().click(screen.getByRole("button", { name: "Options for maria" }));
    await user().click(await screen.findByRole("menuitem", { name: "Remove from project" }));

    const dialog = await screen.findByRole("dialog", { name: "Remove maria?" });
    await user().click(within(dialog).getByRole("button", { name: "Remove from project" }));

    expect(await screen.findByText("Member removed.")).toBeInTheDocument();
    expect(calls.find((call) => call.method === "DELETE")?.path).toBe("/projects/p1/members/u3");
  });
});

describe("ShareDialog as editor", () => {
  it("can invite viewers only and cannot change roles", async () => {
    installFakeApi([
      {
        method: "GET",
        path: /^\/auth\/session$/,
        handle: () => ({ body: { ...SESSION_OWNER, email: "luis@example.com", username: "luis" } }),
      },
      {
        method: "GET",
        path: /^\/projects\/p1\/members$/,
        handle: () => ({ body: MEMBERS }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="editor"
      />,
    );
    await screen.findByText("maria");

    expect(screen.getByLabelText("Email addresses")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Role" })).toBeDisabled();
    expect(screen.queryByRole("combobox", { name: "Role for maria" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Options for maria" })).not.toBeInTheDocument();
  });

  it("can manage only the invitations it sent", async () => {
    installFakeApi([
      {
        method: "GET",
        path: /^\/auth\/session$/,
        handle: () => ({ body: { ...SESSION_OWNER, email: "luis@example.com", username: "luis" } }),
      },
      {
        method: "GET",
        path: /^\/projects\/p1\/members$/,
        handle: () => ({
          body: withInvitations(MEMBERS, MEMBERS.invitations),
        }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="editor"
      />,
    );

    expect(
      await screen.findByRole("button", { name: "Revoke the invitation to sofia@example.com" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Revoke the invitation to bruno@example.com" }),
    ).not.toBeInTheDocument();
  });
});

describe("ShareDialog as viewer", () => {
  it("shows the members read-only, with no invite form and no invitations", async () => {
    installFakeApi([
      {
        method: "GET",
        path: /^\/auth\/session$/,
        handle: () => ({
          body: { ...SESSION_OWNER, email: "maria@example.com", username: "maria" },
        }),
      },
      {
        method: "GET",
        path: /^\/projects\/p1\/members$/,
        handle: () => ({ body: withInvitations(MEMBERS, []) }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="viewer"
      />,
    );

    expect(await screen.findByText("luis")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.queryByLabelText("Email addresses")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Role for luis" })).not.toBeInTheDocument();
    expect(screen.queryByText("Pending invitations")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });
});

describe("ShareDialog for a local project", () => {
  it("explains that sharing needs the cloud and never asks the members endpoint", async () => {
    const { calls } = installFakeApi([
      {
        method: "GET",
        path: /^\/auth\/session$/,
        handle: () => ({ status: 401, body: { error: true, message: "Not authenticated" } }),
      },
    ]);
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="local-1"
        projectName="Sketch"
        currentRole="owner"
        isLocal
      />,
    );

    expect(await screen.findByText("Sharing needs the cloud")).toBeInTheDocument();
    expect(screen.getByText("Sign in to upload this project and share it.")).toBeInTheDocument();
    expect(calls.some((call) => call.path.includes("/members"))).toBe(false);
  });
});

describe("ShareDialog keyboard and accessibility", () => {
  it("closes with Escape while the focus starts on the close button", async () => {
    installFakeApi(membersRoutes(MEMBERS));
    const onClose = vi.fn<() => void>();
    renderWithProviders(
      <ShareDialog
        opened
        onClose={onClose}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );

    await screen.findByText("luis");
    const dialog = screen.getByRole("dialog", { name: 'Share "Storefront"' });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await waitFor(() => {
      expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();
    });

    await user().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape after the focus moved into the invite field", async () => {
    installFakeApi(membersRoutes(MEMBERS));
    const onClose = vi.fn<() => void>();
    renderWithProviders(
      <ShareDialog
        opened
        onClose={onClose}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );

    await screen.findByText("luis");
    await user().click(screen.getByRole("textbox"));
    await user().keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("has no axe violations and no unnamed buttons for an owner", async () => {
    installFakeApi(membersRoutes(MEMBERS));
    renderWithProviders(
      <ShareDialog
        opened
        onClose={() => {}}
        projectId="p1"
        projectName="Storefront"
        currentRole="owner"
      />,
    );

    await screen.findByText("luis");
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
