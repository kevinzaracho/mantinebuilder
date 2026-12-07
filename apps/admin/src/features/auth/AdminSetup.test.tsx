import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_KDF } from "@mantinebuilder/shared/auth";
import { adminSetup } from "@lib/api/admin-auth-api";
import { submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AdminSetup } from "./AdminSetup";

vi.mock("@lib/api/admin-auth-api");

const VALID_PASSWORD = "Tr1cky-horse-staple";
const NINE_CHARACTERS = "Abcdef1!x";
const NO_ADMIN_YET: [readonly unknown[], unknown] = [
  ["admin", "setup-status"],
  { adminExists: false },
];

async function fill(container: HTMLElement, password: string) {
  const [username, email] = container.querySelectorAll<HTMLInputElement>(
    'input[autocomplete="username"], input[autocomplete="email"]',
  );
  await typeInto(username!, "root_admin");
  await typeInto(email!, "admin@example.com");
  await typeInto(
    container.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!,
    password,
  );
}

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AdminSetup", () => {
  it("derives a key with a fresh salt and sends the setup fields, not the password", async () => {
    vi.mocked(adminSetup).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AdminSetup />, {
      path: "/setup",
      queries: [NO_ADMIN_YET],
    });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() => expect(adminSetup).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(adminSetup).mock.calls[0]![0];

    expect(Object.keys(payload).sort()).toEqual([
      "email",
      "passwordIterations",
      "passwordKey",
      "passwordSalt",
      "username",
    ]);
    expect(payload.passwordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(payload.passwordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.passwordIterations).toBe(PASSWORD_KDF.iterations);
    expect(JSON.stringify(payload)).not.toContain(VALID_PASSWORD);

    await waitFor(() =>
      expect(document.querySelector('[data-testid="location"]')?.textContent).toBe(
        "/setup/confirm?email=admin%40example.com",
      ),
    );
  });

  it("blocks a 9-character password on the client", async () => {
    const { container } = await renderScreen(<AdminSetup />, {
      path: "/setup",
      queries: [NO_ADMIN_YET],
    });

    await fill(container, NINE_CHARACTERS);
    expect(container.querySelector('[data-testid="password-strength"]')?.textContent).toContain(
      "Too weak",
    );
    await submit(container.querySelector("form")!);

    expect(container.textContent).toContain(
      "Use at least 10 characters and mix letters, numbers and symbols.",
    );
    expect(adminSetup).not.toHaveBeenCalled();
  });

  it("shows the API's field errors and stays on the form", async () => {
    vi.mocked(adminSetup).mockResolvedValue({
      error: true,
      properties: { email: { errors: ["This email is already in use"] } },
    });
    const { container } = await renderScreen(<AdminSetup />, {
      path: "/setup",
      queries: [NO_ADMIN_YET],
    });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() => expect(container.textContent).toContain("This email is already in use"));
    expect(document.querySelector('[data-testid="location"]')).toBeNull();
  });
});
