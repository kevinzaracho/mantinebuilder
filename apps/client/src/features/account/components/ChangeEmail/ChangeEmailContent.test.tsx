import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { apiPost } from "@lib/api";
import { generateSalt } from "@mantinebuilder/shared/auth";
import { ChangeEmailContent } from "./ChangeEmailContent";

vi.mock("@lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lib/api")>();
  return { ...actual, apiPost: vi.fn() };
});

vi.mock("@components/layout/sidebar/useQuerySessionUser", () => ({
  useQuerySessionUser: () => ({ querySessionUser: { data: { email: "kevin@example.com" } } }),
}));

describe("ChangeEmailContent", () => {
  beforeEach(() => {
    vi.mocked(apiPost).mockReset();
  });

  it("derives the key from the signed-in email and never sends the password", async () => {
    const salt = generateSalt();
    vi.mocked(apiPost).mockImplementation(async (path: string) => {
      if (path === "/auth/prelogin") {
        return { algorithm: "pbkdf2-sha256", iterations: 1_000, salt } as never;
      }
      return { message: "Verification code sent to new email" } as never;
    });

    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MantineProvider>
          <ChangeEmailContent />
        </MantineProvider>
      </QueryClientProvider>,
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/newEmail/), "new@example.com");
    await user.type(
      screen.getByLabelText(/^password/, { selector: "input" }),
      "MantineBuilder2026!",
    );
    await user.click(screen.getByRole("button", { name: "sendVerificationCode" }));

    await waitFor(() =>
      expect(vi.mocked(apiPost)).toHaveBeenCalledWith("/auth/change-email", expect.anything()),
    );
    const body = vi.mocked(apiPost).mock.calls[1]?.[1] as Record<string, unknown>;
    expect(vi.mocked(apiPost).mock.calls[0]).toEqual([
      "/auth/prelogin",
      { identifier: "kevin@example.com" },
    ]);
    expect(body).toEqual({
      newEmail: "new@example.com",
      passwordKey: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
  }, 20_000);
});
