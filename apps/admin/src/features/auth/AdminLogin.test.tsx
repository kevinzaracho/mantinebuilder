import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_RESET_REQUIRED } from "@mantinebuilder/shared/auth";
import { adminPrelogin, adminSignIn } from "@lib/api/admin-auth-api";
import { ApiClientError } from "@lib/api/api-client";
import { queryByText, submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AdminLogin } from "./AdminLogin";

vi.mock("@lib/api/admin-auth-api");

const PLAIN_PASSWORD = "correct horse battery 9";
const PRELOGIN = {
  algorithm: "pbkdf2-sha256",
  iterations: 1_000,
  salt: "AAAAAAAAAAAAAAAAAAAAAA",
} as const;
const SETUP_DONE: [readonly unknown[], unknown] = [
  ["admin", "setup-status"],
  { adminExists: true },
];

async function fillAndSubmit(container: HTMLElement) {
  await typeInto(
    container.querySelector<HTMLInputElement>('input[type="email"]')!,
    "admin@example.com",
  );
  await typeInto(
    container.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')!,
    PLAIN_PASSWORD,
  );
  await submit(container.querySelector("form")!);
}

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AdminLogin", () => {
  it("asks for the salt, derives the key and sends only the key", async () => {
    vi.mocked(adminPrelogin).mockResolvedValue(PRELOGIN);
    vi.mocked(adminSignIn).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AdminLogin />, {
      path: "/login",
      queries: [SETUP_DONE],
    });

    await fillAndSubmit(container);

    await waitFor(() => expect(adminSignIn).toHaveBeenCalledTimes(1));
    expect(adminPrelogin).toHaveBeenCalledWith("admin@example.com");

    const payload = vi.mocked(adminSignIn).mock.calls[0]![0];
    expect(Object.keys(payload).sort()).toEqual(["email", "passwordKey"]);
    expect(payload.email).toBe("admin@example.com");
    expect(payload.passwordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(
      JSON.stringify([vi.mocked(adminPrelogin).mock.calls, vi.mocked(adminSignIn).mock.calls]),
    ).not.toContain(PLAIN_PASSWORD);

    await waitFor(() =>
      expect(document.querySelector('[data-testid="location"]')?.textContent).toBe("/"),
    );
  });

  it("shows the securing state while the key is derived", async () => {
    let releasePrelogin: (value: typeof PRELOGIN) => void = () => undefined;
    vi.mocked(adminPrelogin).mockReturnValue(
      new Promise((resolve) => {
        releasePrelogin = resolve;
      }),
    );
    vi.mocked(adminSignIn).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AdminLogin />, {
      path: "/login",
      queries: [SETUP_DONE],
    });

    await fillAndSubmit(container);

    expect(queryByText(container, "Securing your password…")).not.toBeNull();
    expect(adminSignIn).not.toHaveBeenCalled();

    releasePrelogin(PRELOGIN);
    await waitFor(() => expect(adminSignIn).toHaveBeenCalledTimes(1));
  });

  it("explains a legacy account and links to the reset-by-code flow", async () => {
    vi.mocked(adminPrelogin).mockResolvedValue(PRELOGIN);
    vi.mocked(adminSignIn).mockRejectedValue(
      new ApiClientError(
        "Your password must be reset. Use the forgot password flow.",
        409,
        undefined,
        PASSWORD_RESET_REQUIRED,
      ),
    );
    const { container } = await renderScreen(<AdminLogin />, {
      path: "/login",
      queries: [SETUP_DONE],
    });

    await fillAndSubmit(container);

    await waitFor(() =>
      expect(container.querySelector('[data-testid="legacy-password-alert"]')).not.toBeNull(),
    );
    const alert = container.querySelector('[data-testid="legacy-password-alert"]')!;
    expect(alert.textContent).toContain("Password reset required");
    expect(alert.querySelector("a")?.getAttribute("href")).toBe(
      "/forgot-password?email=admin%40example.com",
    );

    // No generic "Login failed" toast and no navigation.
    expect(document.body.textContent).not.toContain("Login failed");
    expect(document.querySelector('[data-testid="location"]')).toBeNull();
  });

  it("still reports wrong credentials as a login failure", async () => {
    vi.mocked(adminPrelogin).mockResolvedValue(PRELOGIN);
    vi.mocked(adminSignIn).mockRejectedValue(new ApiClientError("Invalid credentials", 401));
    const { container } = await renderScreen(<AdminLogin />, {
      path: "/login",
      queries: [SETUP_DONE],
    });

    await fillAndSubmit(container);

    await waitFor(() => expect(document.body.textContent).toContain("Login failed"));
    expect(document.body.textContent).toContain("Invalid credentials");
    expect(container.querySelector('[data-testid="legacy-password-alert"]')).toBeNull();
  });
});
