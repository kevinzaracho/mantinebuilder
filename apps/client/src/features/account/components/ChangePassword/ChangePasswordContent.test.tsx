import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { apiPost, ApiClientError } from "@lib/api";
import { generateSalt } from "@mantinebuilder/shared/auth";
import { ChangePasswordContent } from "./ChangePasswordContent";

vi.mock("@lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lib/api")>();
  return { ...actual, apiPost: vi.fn() };
});

vi.mock("@components/layout/sidebar/useQuerySessionUser", () => ({
  useQuerySessionUser: () => ({ querySessionUser: { data: { email: "kevin@example.com" } } }),
}));

const CURRENT = "MantineBuilder2026!";
const NEW = "Passphrase-Long-2026";
const SLOW_TEST_MS = 20_000;

function renderForm() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MantineProvider>
        <ChangePasswordContent />
      </MantineProvider>
    </QueryClientProvider>,
  );
}

async function fillAndSubmit(current: string, next: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/currentPassword/), current);
  await user.type(screen.getByLabelText(/^newPassword/), next);
  await user.click(screen.getByRole("button", { name: "changePassword" }));
}

describe("ChangePasswordContent", () => {
  beforeEach(() => {
    vi.mocked(apiPost).mockReset();
  });

  it(
    "proves the current password with prelogin and sends only derived keys",
    async () => {
      const salt = generateSalt();
      vi.mocked(apiPost).mockImplementation(async (path: string) => {
        if (path === "/auth/prelogin") {
          return { algorithm: "pbkdf2-sha256", iterations: 1_000, salt } as never;
        }
        return { message: "Password changed successfully" } as never;
      });

      renderForm();
      await fillAndSubmit(CURRENT, NEW);

      await waitFor(() =>
        expect(vi.mocked(apiPost)).toHaveBeenCalledWith("/auth/change-password", expect.anything()),
      );
      expect(vi.mocked(apiPost)).toHaveBeenNthCalledWith(1, "/auth/prelogin", {
        identifier: "kevin@example.com",
      });

      const body = vi.mocked(apiPost).mock.calls[1]?.[1] as Record<string, unknown>;
      expect(body).toMatchObject({
        newPasswordIterations: 600_000,
        revokeOtherSessions: false,
      });
      expect(body.currentPasswordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(body.newPasswordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(body.newPasswordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
      expect(JSON.stringify(body)).not.toContain(CURRENT);
      expect(JSON.stringify(body)).not.toContain(NEW);
    },
    SLOW_TEST_MS,
  );

  it("blocks a new password that fails the policy before any request", async () => {
    renderForm();
    await fillAndSubmit(CURRENT, "short1");

    await waitFor(() => expect(screen.getAllByText("passwordPolicy").length).toBeGreaterThan(1));
    expect(vi.mocked(apiPost)).not.toHaveBeenCalled();
  });

  it(
    "explains a legacy account and links to the email reset instead of the raw error",
    async () => {
      const salt = generateSalt();
      vi.mocked(apiPost).mockImplementation(async (path: string) => {
        if (path === "/auth/prelogin") {
          return { algorithm: "pbkdf2-sha256", iterations: 1_000, salt } as never;
        }
        throw new ApiClientError("bcrypt account", 409, undefined, "PASSWORD_RESET_REQUIRED");
      });

      renderForm();
      await fillAndSubmit(CURRENT, NEW);

      expect(await screen.findByText("passwordResetRequired")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "passwordResetLink" })).toHaveAttribute(
        "href",
        expect.stringContaining("/forgot-password"),
      );
    },
    SLOW_TEST_MS,
  );
});
