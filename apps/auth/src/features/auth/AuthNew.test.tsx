import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_KDF } from "@mantinebuilder/shared/auth";
import { signUp } from "@lib/api/auth-api";
import { submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AuthNew } from "./AuthNew";

vi.mock("@lib/api/auth-api");

const VALID_PASSWORD = "Tr1cky-horse-staple";
const NINE_CHARACTERS = "Abcdef1!x";

async function fill(container: HTMLElement, password: string) {
  await typeInto(container.querySelector<HTMLInputElement>('input[name="username"]')!, "kevin_z");
  await typeInto(
    container.querySelector<HTMLInputElement>('input[name="email"]')!,
    "kevin@example.com",
  );
  await typeInto(container.querySelector<HTMLInputElement>('input[name="password"]')!, password);
}

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AuthNew", () => {
  it("derives a key with a fresh salt and sends the setup fields, not the password", async () => {
    vi.mocked(signUp).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AuthNew />, { path: "/auth/new" });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() => expect(signUp).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(signUp).mock.calls[0]![0];

    expect(Object.keys(payload).sort()).toEqual([
      "email",
      "passwordIterations",
      "passwordKey",
      "passwordSalt",
      "username",
    ]);
    expect(payload.username).toBe("kevin_z");
    expect(payload.email).toBe("kevin@example.com");
    expect(payload.passwordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(payload.passwordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.passwordIterations).toBe(PASSWORD_KDF.iterations);
    expect(JSON.stringify(payload)).not.toContain(VALID_PASSWORD);

    await waitFor(() =>
      expect(document.querySelector('[data-testid="location"]')?.textContent).toBe(
        "/auth/new/confirm?email=kevin%40example.com",
      ),
    );
  });

  it("blocks a 9-character password on the client and explains why", async () => {
    const { container } = await renderScreen(<AuthNew />, { path: "/auth/new" });

    await fill(container, NINE_CHARACTERS);
    // The meter reacts while typing.
    const meter = container.querySelector('[data-testid="password-strength"]');
    expect(meter?.textContent).toContain("Too weak");
    expect(meter?.textContent).toContain("Use at least 10 characters.");

    await submit(container.querySelector("form")!);

    expect(container.textContent).toContain(
      "Use at least 10 characters and mix letters, numbers and symbols.",
    );
    expect(signUp).not.toHaveBeenCalled();
  });

  it("shows the API's field errors and stays on the form", async () => {
    vi.mocked(signUp).mockResolvedValue({
      error: true,
      properties: { email: { errors: ["This email is already registered"] } },
    });
    const { container } = await renderScreen(<AuthNew />, { path: "/auth/new" });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(container.textContent).toContain("This email is already registered"),
    );
    expect(document.querySelector('[data-testid="location"]')).toBeNull();
  });

  it("goes to the code screen when the address has a pending registration", async () => {
    vi.mocked(signUp).mockResolvedValue({
      error: "There's already a pending registration for this email",
      message: "Please check your email for the verification code",
    });
    const { container } = await renderScreen(<AuthNew />, { path: "/auth/new" });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(document.querySelector('[data-testid="location"]')?.textContent).toBe(
        "/auth/new/confirm?email=kevin%40example.com",
      ),
    );
  });
});
