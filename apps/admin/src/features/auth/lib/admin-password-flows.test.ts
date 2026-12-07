import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_RESET_REQUIRED } from "@mantinebuilder/shared/auth";
import { ApiClientError, apiPost } from "@lib/api/api-client";
import {
  changeAdminPasswordWithCurrent,
  interpretSetupResponse,
  resetAdminPasswordWithCode,
  setupAdmin,
  signInAdmin,
  WeakPasswordError,
  type SubmitPhase,
} from "./admin-password-flows";

vi.mock("@lib/api/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@lib/api/api-client")>()),
  apiPost: vi.fn<typeof import("@lib/api/api-client").apiPost>(),
}));

const PASSWORD = "Tr1cky-horse-staple";
const PRELOGIN = {
  algorithm: "pbkdf2-sha256",
  iterations: 1_000,
  salt: "AAAAAAAAAAAAAAAAAAAAAA",
} as const;

afterEach(() => {
  vi.resetAllMocks();
});

describe("signInAdmin", () => {
  it("calls prelogin with the email, then derives, then sends only the key", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce(PRELOGIN).mockResolvedValueOnce({ success: true });
    const phases: SubmitPhase[] = [];

    const outcome = await signInAdmin({ email: " admin@example.com ", password: PASSWORD }, (p) =>
      phases.push(p),
    );

    expect(outcome).toEqual({ status: "signed-in" });
    expect(phases).toEqual(["securing", "sending"]);

    const [prelogin, signIn] = vi.mocked(apiPost).mock.calls;
    expect(prelogin).toEqual(["/admin/auth/prelogin", { email: "admin@example.com" }]);
    expect(signIn![0]).toBe("/admin/auth/sign-in");
    const body = signIn![1] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["email", "passwordKey"]);
    expect(JSON.stringify(vi.mocked(apiPost).mock.calls)).not.toContain(PASSWORD);
  });

  it("reads 409 PASSWORD_RESET_REQUIRED and 403 EMAIL_NOT_VERIFIED as outcomes", async () => {
    vi.mocked(apiPost)
      .mockResolvedValueOnce(PRELOGIN)
      .mockRejectedValueOnce(new ApiClientError("legacy", 409, undefined, PASSWORD_RESET_REQUIRED))
      .mockResolvedValueOnce(PRELOGIN)
      .mockRejectedValueOnce(
        new ApiClientError("unverified", 403, undefined, "EMAIL_NOT_VERIFIED"),
      );

    await expect(signInAdmin({ email: "a@b.co", password: PASSWORD })).resolves.toEqual({
      status: "password-reset-required",
    });
    await expect(signInAdmin({ email: "a@b.co", password: PASSWORD })).resolves.toEqual({
      status: "email-not-verified",
    });
  });

  it("rethrows other API failures", async () => {
    vi.mocked(apiPost)
      .mockResolvedValueOnce(PRELOGIN)
      .mockRejectedValueOnce(new ApiClientError("Invalid credentials", 401));

    await expect(signInAdmin({ email: "a@b.co", password: PASSWORD })).rejects.toThrow(
      "Invalid credentials",
    );
  });
});

describe("setupAdmin", () => {
  it("refuses a weak password before deriving or sending", async () => {
    await expect(
      setupAdmin({ username: "root", email: "a@b.co", password: "Abcdef1!x" }),
    ).rejects.toBeInstanceOf(WeakPasswordError);
    expect(apiPost).not.toHaveBeenCalled();
  });

  it("maps the API's field errors", () => {
    expect(
      interpretSetupResponse({
        error: true,
        properties: { username: { errors: ["This username is already in use"] } },
      }),
    ).toEqual({
      status: "rejected",
      fieldErrors: { username: "This username is already in use" },
      message: undefined,
    });
  });
});

describe("resetAdminPasswordWithCode", () => {
  it("refuses a weak password before sending", async () => {
    await expect(
      resetAdminPasswordWithCode({ email: "a@b.co", code: "123456", password: "Abcdef1!x" }),
    ).rejects.toBeInstanceOf(WeakPasswordError);
    expect(apiPost).not.toHaveBeenCalled();
  });
});

describe("changeAdminPasswordWithCurrent", () => {
  it("derives the current key from prelogin and a fresh setup for the new password", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce(PRELOGIN).mockResolvedValueOnce({ success: true });

    const outcome = await changeAdminPasswordWithCurrent({
      email: "admin@example.com",
      currentPassword: "the-old-password-1",
      newPassword: PASSWORD,
    });

    expect(outcome).toEqual({ status: "changed" });
    const [prelogin, change] = vi.mocked(apiPost).mock.calls;
    expect(prelogin).toEqual(["/admin/auth/prelogin", { email: "admin@example.com" }]);
    expect(change![0]).toBe("/admin/auth/change-password");
    expect(Object.keys(change![1] as object).sort()).toEqual([
      "currentPasswordKey",
      "newPasswordIterations",
      "newPasswordKey",
      "newPasswordSalt",
    ]);
  });

  it("does not prove anything when the new password is weak", async () => {
    await expect(
      changeAdminPasswordWithCurrent({
        email: "admin@example.com",
        currentPassword: "the-old-password-1",
        newPassword: "Abcdef1!x",
      }),
    ).rejects.toBeInstanceOf(WeakPasswordError);
    expect(apiPost).not.toHaveBeenCalled();
  });
});
