import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_KDF } from "@mantinebuilder/shared/auth";
import { confirmPasswordRecovery } from "@lib/api/auth-api";
import { submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AuthResetPassword } from "./AuthResetPassword";

vi.mock("@lib/api/auth-api");

const VALID_PASSWORD = "Tr1cky-horse-staple";
const NINE_CHARACTERS = "Abcdef1!x";

/** The six single-digit boxes of the verification code. */
async function enterCode(container: HTMLElement, code: string) {
  const boxes = [...container.querySelectorAll<HTMLInputElement>("input[inputmode='numeric']")];
  expect(boxes).toHaveLength(6);
  for (const [index, box] of boxes.entries()) {
    await typeInto(box, code[index]!);
  }
}

async function fill(container: HTMLElement, password: string, confirm = password) {
  await enterCode(container, "123456");
  await typeInto(container.querySelector<HTMLInputElement>('input[name="password"]')!, password);
  await typeInto(
    container.querySelector<HTMLInputElement>('input[name="confirmPassword"]')!,
    confirm,
  );
}

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AuthResetPassword", () => {
  it("derives the new key and sends the code with the setup fields", async () => {
    vi.mocked(confirmPasswordRecovery).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AuthResetPassword />, {
      path: "/auth/reset-password",
      entry: "/auth/reset-password?identifier=kevin%40example.com",
    });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() => expect(confirmPasswordRecovery).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(confirmPasswordRecovery).mock.calls[0]![0];

    expect(Object.keys(payload).sort()).toEqual([
      "code",
      "identifier",
      "newPasswordIterations",
      "newPasswordKey",
      "newPasswordSalt",
    ]);
    expect(payload.identifier).toBe("kevin@example.com");
    expect(payload.code).toBe("123456");
    expect(payload.newPasswordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(payload.newPasswordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.newPasswordIterations).toBe(PASSWORD_KDF.iterations);
    expect(JSON.stringify(payload)).not.toContain(VALID_PASSWORD);

    await waitFor(() => expect(container.textContent).toContain("Password reset successful"));
  });

  it("blocks a 9-character password on the client", async () => {
    const { container } = await renderScreen(<AuthResetPassword />, {
      path: "/auth/reset-password",
      entry: "/auth/reset-password?identifier=kevin%40example.com",
    });

    await fill(container, NINE_CHARACTERS);
    await submit(container.querySelector("form")!);

    expect(container.textContent).toContain(
      "Use at least 10 characters and mix letters, numbers and symbols.",
    );
    expect(container.querySelector('[data-testid="password-strength"]')?.textContent).toContain(
      "Too weak",
    );
    expect(confirmPasswordRecovery).not.toHaveBeenCalled();
  });

  it("does not send when the two passwords differ", async () => {
    const { container } = await renderScreen(<AuthResetPassword />, {
      path: "/auth/reset-password",
      entry: "/auth/reset-password?identifier=kevin%40example.com",
    });

    await fill(container, VALID_PASSWORD, `${VALID_PASSWORD}!`);
    await submit(container.querySelector("form")!);

    expect(container.textContent).toContain("Passwords do not match");
    expect(confirmPasswordRecovery).not.toHaveBeenCalled();
  });
});
