/**
 * Submit flows of the admin forms that carry a password.
 *
 * The API never receives the password. Each flow runs in the browser, in this order:
 * 1. check the password policy (when a new password is being set),
 * 2. ask `/admin/auth/prelogin` for the salt (only when an existing password is being proved),
 * 3. derive the key with PBKDF2 (about half a second, reported as the "securing" phase),
 * 4. send the key fields defined by the shared schemas.
 */

import {
  derivePasswordSetup,
  deriveSignInPasswordKey,
  evaluatePassword,
  PASSWORD_RESET_REQUIRED,
} from "@mantinebuilder/shared/auth";
import type {
  AdminChangePasswordData,
  AdminLoginData,
  AdminResetPasswordData,
  AdminSetupData,
} from "@mantinebuilder/shared/schemas";
import {
  adminPrelogin,
  adminSetup,
  adminSignIn,
  changeAdminPassword,
  resetAdminPassword,
  type AdminSetupResponse,
  type FieldErrors,
} from "@lib/api/admin-auth-api";
import { ApiClientError } from "@lib/api/api-client";

/** Where a submit is: deriving the key in the browser, or waiting for the API. */
export type SubmitPhase = "idle" | "securing" | "sending";

export type PhaseListener = (phase: SubmitPhase) => void;

/** Thrown when a flow is started with a password the policy rejects. Forms check first. */
export class WeakPasswordError extends Error {
  constructor() {
    super("The password does not meet the password policy");
    this.name = "WeakPasswordError";
  }
}

function assertAcceptablePassword(password: string): void {
  if (!evaluatePassword(password).accepted) {
    throw new WeakPasswordError();
  }
}

/** Whether the API refused because the account still has a legacy password. */
export function isPasswordResetRequired(error: unknown): boolean {
  return error instanceof ApiClientError && error.code === PASSWORD_RESET_REQUIRED;
}

// ---------------------------------------------------------------------------------------------
// Sign in
// ---------------------------------------------------------------------------------------------

export type AdminSignInOutcome =
  | { status: "signed-in" }
  /** Legacy account: it has to set a new password with an emailed code first. */
  | { status: "password-reset-required" }
  | { status: "email-not-verified" };

/** prelogin -> derive -> sign-in. No password policy: older accounts may predate it. */
export async function signInAdmin(
  input: { email: string; password: string },
  onPhase?: PhaseListener,
): Promise<AdminSignInOutcome> {
  const email = input.email.trim();

  onPhase?.("securing");
  const params = await adminPrelogin(email);
  const passwordKey = await deriveSignInPasswordKey(input.password, params);

  onPhase?.("sending");
  const payload: AdminLoginData = { email, passwordKey };
  try {
    await adminSignIn(payload);
    return { status: "signed-in" };
  } catch (error) {
    if (isPasswordResetRequired(error)) {
      return { status: "password-reset-required" };
    }
    if (error instanceof ApiClientError && error.code === "EMAIL_NOT_VERIFIED") {
      return { status: "email-not-verified" };
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// First-run setup
// ---------------------------------------------------------------------------------------------

export type AdminSetupField = "username" | "email" | "password";

export type AdminSetupOutcome =
  | { status: "created" }
  | { status: "rejected"; fieldErrors: Partial<Record<AdminSetupField, string>>; message?: string };

/** Joins the API's per-field messages, one per line. */
function joinErrors(properties: FieldErrors | undefined, ...names: string[]): string | undefined {
  const messages = names.flatMap((name) => properties?.[name]?.errors ?? []);
  return messages.length > 0 ? messages.join(".\n") : undefined;
}

export function interpretSetupResponse(body: AdminSetupResponse): AdminSetupOutcome {
  if (body.success === true) {
    return { status: "created" };
  }

  const fieldErrors: Partial<Record<AdminSetupField, string>> = {};
  const username = joinErrors(body.properties, "username");
  const email = joinErrors(body.properties, "email");
  // The password travels as a derived key: any complaint about it is a client bug, not advice.
  const password = joinErrors(body.properties, "passwordKey", "passwordSalt", "passwordIterations");
  if (username) fieldErrors.username = username;
  if (email) fieldErrors.email = email;
  if (password) fieldErrors.password = password;

  return { status: "rejected", fieldErrors, message: body.message };
}

/** policy -> derive (new salt) -> setup. */
export async function setupAdmin(
  input: { username: string; email: string; password: string },
  onPhase?: PhaseListener,
): Promise<AdminSetupOutcome> {
  assertAcceptablePassword(input.password);

  onPhase?.("securing");
  const setup = await derivePasswordSetup(input.password);

  onPhase?.("sending");
  const payload: AdminSetupData = {
    username: input.username.trim(),
    email: input.email.trim(),
    passwordKey: setup.passwordKey,
    passwordSalt: setup.passwordSalt,
    passwordIterations: setup.passwordIterations,
  };
  return interpretSetupResponse(await adminSetup(payload));
}

// ---------------------------------------------------------------------------------------------
// Reset password (with the emailed code)
// ---------------------------------------------------------------------------------------------

/** policy -> derive (new salt) -> reset-password. Failures are thrown as `ApiClientError`. */
export async function resetAdminPasswordWithCode(
  input: { email: string; code: string; password: string },
  onPhase?: PhaseListener,
): Promise<void> {
  assertAcceptablePassword(input.password);

  onPhase?.("securing");
  const setup = await derivePasswordSetup(input.password);

  onPhase?.("sending");
  const payload: AdminResetPasswordData = {
    email: input.email.trim(),
    code: input.code,
    newPasswordKey: setup.passwordKey,
    newPasswordSalt: setup.passwordSalt,
    newPasswordIterations: setup.passwordIterations,
  };
  await resetAdminPassword(payload);
}

// ---------------------------------------------------------------------------------------------
// Change password (signed in)
// ---------------------------------------------------------------------------------------------

export type AdminChangePasswordOutcome =
  | { status: "changed" }
  /** Legacy account: the current password cannot be proved, so it has to be reset by code. */
  | { status: "password-reset-required" };

/**
 * policy -> prelogin for the admin's email -> derive the current key and a fresh setup for the
 * new password -> change-password.
 */
export async function changeAdminPasswordWithCurrent(
  input: { email: string; currentPassword: string; newPassword: string },
  onPhase?: PhaseListener,
): Promise<AdminChangePasswordOutcome> {
  assertAcceptablePassword(input.newPassword);

  onPhase?.("securing");
  try {
    const params = await adminPrelogin(input.email);
    const [currentPasswordKey, setup] = await Promise.all([
      deriveSignInPasswordKey(input.currentPassword, params),
      derivePasswordSetup(input.newPassword),
    ]);

    onPhase?.("sending");
    const payload: AdminChangePasswordData = {
      currentPasswordKey,
      newPasswordKey: setup.passwordKey,
      newPasswordSalt: setup.passwordSalt,
      newPasswordIterations: setup.passwordIterations,
    };
    await changeAdminPassword(payload);
    return { status: "changed" };
  } catch (error) {
    if (isPasswordResetRequired(error)) {
      return { status: "password-reset-required" };
    }
    throw error;
  }
}
