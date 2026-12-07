import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_KDF, PASSWORD_RESET_REQUIRED } from "@mantinebuilder/shared/auth";
import { adminPrelogin, changeAdminPassword } from "@lib/api/admin-auth-api";
import { ApiClientError } from "@lib/api/api-client";
import { submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AdminSettings } from "./AdminSettings";

vi.mock("@lib/api/admin-auth-api");

const CURRENT_PASSWORD = "the-old-password-1";
const NEW_PASSWORD = "Tr1cky-horse-staple";
const NINE_CHARACTERS = "Abcdef1!x";
const PRELOGIN = {
  algorithm: "pbkdf2-sha256",
  iterations: 1_000,
  salt: "AAAAAAAAAAAAAAAAAAAAAA",
} as const;
const SESSION: [readonly unknown[], unknown] = [
  ["admin", "session"],
  { email: "admin@example.com", username: "root_admin" },
];

async function fill(container: HTMLElement, newPassword: string) {
  await typeInto(
    container.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')!,
    CURRENT_PASSWORD,
  );
  await typeInto(
    container.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!,
    newPassword,
  );
}

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AdminSettings: change password", () => {
  it("proves the current password through prelogin and sends only keys", async () => {
    vi.mocked(adminPrelogin).mockResolvedValue(PRELOGIN);
    vi.mocked(changeAdminPassword).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AdminSettings />, {
      path: "/settings",
      queries: [SESSION],
    });

    await fill(container, NEW_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() => expect(changeAdminPassword).toHaveBeenCalledTimes(1));
    expect(adminPrelogin).toHaveBeenCalledWith("admin@example.com");

    const payload = vi.mocked(changeAdminPassword).mock.calls[0]![0];
    expect(Object.keys(payload).sort()).toEqual([
      "currentPasswordKey",
      "newPasswordIterations",
      "newPasswordKey",
      "newPasswordSalt",
    ]);
    expect(payload.currentPasswordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(payload.newPasswordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(payload.newPasswordKey).not.toBe(payload.currentPasswordKey);
    expect(payload.newPasswordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.newPasswordIterations).toBe(PASSWORD_KDF.iterations);

    const everything = JSON.stringify([
      vi.mocked(adminPrelogin).mock.calls,
      vi.mocked(changeAdminPassword).mock.calls,
    ]);
    expect(everything).not.toContain(CURRENT_PASSWORD);
    expect(everything).not.toContain(NEW_PASSWORD);

    await waitFor(() => expect(document.body.textContent).toContain("Password updated"));
  });

  it("blocks a 9-character new password on the client", async () => {
    const { container } = await renderScreen(<AdminSettings />, {
      path: "/settings",
      queries: [SESSION],
    });

    await fill(container, NINE_CHARACTERS);
    await submit(container.querySelector("form")!);

    expect(container.textContent).toContain(
      "Use at least 10 characters and mix letters, numbers and symbols.",
    );
    expect(adminPrelogin).not.toHaveBeenCalled();
    expect(changeAdminPassword).not.toHaveBeenCalled();
  });

  it("explains a legacy account instead of showing a generic error", async () => {
    vi.mocked(adminPrelogin).mockResolvedValue(PRELOGIN);
    vi.mocked(changeAdminPassword).mockRejectedValue(
      new ApiClientError(
        "Your password must be reset. Use the forgot password flow.",
        409,
        undefined,
        PASSWORD_RESET_REQUIRED,
      ),
    );
    const { container } = await renderScreen(<AdminSettings />, {
      path: "/settings",
      queries: [SESSION],
    });

    await fill(container, NEW_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(container.querySelector('[data-testid="legacy-password-alert"]')).not.toBeNull(),
    );
    const alert = container.querySelector('[data-testid="legacy-password-alert"]')!;
    expect(alert.textContent).toContain("Password reset required");
    expect(alert.querySelector("a")?.getAttribute("href")).toBe(
      "/forgot-password?email=admin%40example.com",
    );
    expect(document.body.textContent).not.toContain("Could not change password");
    expect(document.body.textContent).not.toContain("Password updated");
  });
});
