import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_KDF } from "@mantinebuilder/shared/auth";
import { resetAdminPassword } from "@lib/api/admin-auth-api";
import { submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AdminResetPassword } from "./AdminResetPassword";

vi.mock("@lib/api/admin-auth-api");

const VALID_PASSWORD = "Tr1cky-horse-staple";
const NINE_CHARACTERS = "Abcdef1!x";

async function fill(container: HTMLElement, password: string) {
  const boxes = [...container.querySelectorAll<HTMLInputElement>("input[inputmode='numeric']")];
  expect(boxes).toHaveLength(6);
  for (const [index, box] of boxes.entries()) {
    await typeInto(box, "123456"[index]!);
  }
  await typeInto(
    container.querySelector<HTMLInputElement>('input[autocomplete="new-password"]')!,
    password,
  );
}

const ENTRY = "/reset-password?email=admin%40example.com";

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AdminResetPassword", () => {
  it("derives the new key and sends the code with the setup fields", async () => {
    vi.mocked(resetAdminPassword).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AdminResetPassword />, {
      path: "/reset-password",
      entry: ENTRY,
    });

    await fill(container, VALID_PASSWORD);
    await submit(container.querySelector("form")!);

    await waitFor(() => expect(resetAdminPassword).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(resetAdminPassword).mock.calls[0]![0];

    expect(Object.keys(payload).sort()).toEqual([
      "code",
      "email",
      "newPasswordIterations",
      "newPasswordKey",
      "newPasswordSalt",
    ]);
    expect(payload.email).toBe("admin@example.com");
    expect(payload.code).toBe("123456");
    expect(payload.newPasswordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(payload.newPasswordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.newPasswordIterations).toBe(PASSWORD_KDF.iterations);
    expect(JSON.stringify(payload)).not.toContain(VALID_PASSWORD);

    await waitFor(() =>
      expect(document.querySelector('[data-testid="location"]')?.textContent).toBe("/login"),
    );
  });

  it("blocks a 9-character password on the client", async () => {
    const { container } = await renderScreen(<AdminResetPassword />, {
      path: "/reset-password",
      entry: ENTRY,
    });

    await fill(container, NINE_CHARACTERS);
    await submit(container.querySelector("form")!);

    expect(container.textContent).toContain(
      "Use at least 10 characters and mix letters, numbers and symbols.",
    );
    expect(resetAdminPassword).not.toHaveBeenCalled();
  });
});
