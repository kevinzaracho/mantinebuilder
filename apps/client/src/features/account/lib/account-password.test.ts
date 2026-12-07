import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { apiPost, ApiClientError } from "@lib/api";
import { derivePasswordKey, generateSalt } from "@mantinebuilder/shared/auth";
import { deriveCurrentPasswordKey, isPasswordResetRequired } from "./account-password";

vi.mock("@lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lib/api")>();
  return { ...actual, apiPost: vi.fn() };
});

describe("deriveCurrentPasswordKey", () => {
  beforeEach(() => {
    vi.mocked(apiPost).mockReset();
  });

  it("asks prelogin for the signed-in identifier and derives with its salt", async () => {
    const salt = generateSalt();
    vi.mocked(apiPost).mockResolvedValue({
      algorithm: "pbkdf2-sha256",
      iterations: 1_000,
      salt,
    } as never);

    const key = await deriveCurrentPasswordKey("kevin@example.com", "MantineBuilder2026!");

    expect(apiPost).toHaveBeenCalledWith("/auth/prelogin", { identifier: "kevin@example.com" });
    expect(key).toBe(await derivePasswordKey("MantineBuilder2026!", salt, 1_000));
  });

  it("does not call the API while the session is still loading", async () => {
    await expect(deriveCurrentPasswordKey(undefined, "MantineBuilder2026!")).rejects.toThrow(
      "Your session is still loading",
    );
    expect(apiPost).not.toHaveBeenCalled();
  });
});

describe("isPasswordResetRequired", () => {
  it("recognises the legacy 409 code only", () => {
    expect(
      isPasswordResetRequired(
        new ApiClientError("Reset first", 409, undefined, "PASSWORD_RESET_REQUIRED"),
      ),
    ).toBe(true);
    expect(isPasswordResetRequired(new ApiClientError("Incorrect", 400))).toBe(false);
    expect(isPasswordResetRequired(new Error("network"))).toBe(false);
  });
});
