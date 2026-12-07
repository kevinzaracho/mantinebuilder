import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_KDF, PASSWORD_RESET_REQUIRED } from "@mantinebuilder/shared/auth";
import { apiPost } from "@lib/api/api-client";
import {
  interpretSignInResponse,
  interpretSignUpResponse,
  resetPasswordWithCode,
  signInWithPassword,
  signUpWithPassword,
  WeakPasswordError,
  type SubmitPhase,
} from "./password-flows";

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

describe("signInWithPassword", () => {
  it("calls prelogin, then derives, then sends only the key", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce(PRELOGIN).mockResolvedValueOnce({ success: true });
    const phases: SubmitPhase[] = [];

    const outcome = await signInWithPassword(
      { identifier: " kevin@example.com ", password: PASSWORD, easySignIn: true },
      (phase) => phases.push(phase),
    );

    expect(outcome).toEqual({ status: "signed-in" });
    expect(phases).toEqual(["securing", "sending"]);

    const [prelogin, signIn] = vi.mocked(apiPost).mock.calls;
    expect(prelogin).toEqual(["/auth/prelogin", { identifier: "kevin@example.com" }]);
    expect(signIn![0]).toBe("/auth/sign-in");
    expect(signIn![2]).toEqual({ returnError: true });

    const body = signIn![1] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["easySignIn", "identifier", "passwordKey"]);
    expect(body.passwordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(vi.mocked(apiPost).mock.calls)).not.toContain(PASSWORD);
  });

  it("does not apply the password policy: older accounts may have weaker passwords", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce(PRELOGIN).mockResolvedValueOnce({ success: true });

    await expect(signInWithPassword({ identifier: "kevin", password: "short" })).resolves.toEqual({
      status: "signed-in",
    });
  });

  it("does not call sign-in when prelogin fails", async () => {
    vi.mocked(apiPost).mockRejectedValueOnce(new Error("offline"));

    await expect(signInWithPassword({ identifier: "kevin", password: PASSWORD })).rejects.toThrow(
      "offline",
    );
    expect(apiPost).toHaveBeenCalledTimes(1);
  });
});

describe("interpretSignInResponse", () => {
  it("reads success, unverified, legacy and rejected answers", () => {
    expect(interpretSignInResponse({ success: true })).toEqual({ status: "signed-in" });
    expect(
      interpretSignInResponse({ error: true, code: "EMAIL_NOT_VERIFIED", email: "a@b.co" }),
    ).toEqual({ status: "email-not-verified", email: "a@b.co" });
    expect(interpretSignInResponse({ error: true, code: PASSWORD_RESET_REQUIRED })).toEqual({
      status: "password-reset-required",
    });
    expect(interpretSignInResponse({ error: true, message: "Invalid credentials" })).toEqual({
      status: "rejected",
      message: "Invalid credentials",
    });
  });
});

describe("signUpWithPassword", () => {
  it("derives a fresh setup and sends the shared sign-up fields", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce({ success: true });

    const outcome = await signUpWithPassword({
      username: "kevin_z",
      email: "kevin@example.com",
      password: PASSWORD,
    });

    expect(outcome).toEqual({ status: "created" });
    const [path, body] = vi.mocked(apiPost).mock.calls[0]!;
    expect(path).toBe("/auth/sign-up");
    expect(body).toMatchObject({
      username: "kevin_z",
      email: "kevin@example.com",
      passwordIterations: PASSWORD_KDF.iterations,
    });
    expect(JSON.stringify(body)).not.toContain(PASSWORD);
  });

  it("refuses a password the policy rejects before deriving or sending", async () => {
    await expect(
      signUpWithPassword({
        username: "kevin_z",
        email: "kevin@example.com",
        password: "Abcdef1!x",
      }),
    ).rejects.toBeInstanceOf(WeakPasswordError);
    expect(apiPost).not.toHaveBeenCalled();
  });
});

describe("interpretSignUpResponse", () => {
  it("maps the API's field errors to the form fields", () => {
    expect(
      interpretSignUpResponse({
        error: true,
        properties: {
          username: { errors: ["This username is already taken"] },
          email: { errors: ["This email is already registered"] },
        },
      }),
    ).toEqual({
      status: "rejected",
      fieldErrors: {
        username: "This username is already taken",
        email: "This email is already registered",
      },
      message: undefined,
    });
  });

  it("recognises the pending registration answer", () => {
    expect(
      interpretSignUpResponse({ error: "There's already a pending registration for this email" }),
    ).toEqual({ status: "pending-registration" });
  });
});

describe("resetPasswordWithCode", () => {
  it("sends the code with the new key, salt and iterations", async () => {
    vi.mocked(apiPost).mockResolvedValueOnce({ success: true });

    await resetPasswordWithCode({ identifier: "kevin", code: "123456", password: PASSWORD });

    const [path, body] = vi.mocked(apiPost).mock.calls[0]!;
    expect(path).toBe("/auth/reset-password");
    expect(Object.keys(body as object).sort()).toEqual([
      "code",
      "identifier",
      "newPasswordIterations",
      "newPasswordKey",
      "newPasswordSalt",
    ]);
    expect(JSON.stringify(body)).not.toContain(PASSWORD);
  });

  it("refuses a weak password before sending", async () => {
    await expect(
      resetPasswordWithCode({ identifier: "kevin", code: "123456", password: "Abcdef1!x" }),
    ).rejects.toBeInstanceOf(WeakPasswordError);
    expect(apiPost).not.toHaveBeenCalled();
  });
});
