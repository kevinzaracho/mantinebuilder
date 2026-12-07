/**
 * Submit flows of the forms that carry a password.
 *
 * The API never receives the password. Each flow runs in the browser, in this order:
 * 1. check the password policy (when a new password is being set),
 * 2. ask `/auth/prelogin` for the salt (only when an existing password is being proved),
 * 3. derive the key with PBKDF2 (about half a second, reported as the "securing" phase),
 * 4. send the key fields defined by the shared schemas.
 */

import {
  derivePasswordSetup,
  deriveSignInPasswordKey,
  evaluatePassword,
} from "@mantinebuilder/shared/auth";
import type { ConfirmRecoveryData, LoginData, SignUpData } from "@mantinebuilder/shared/schemas";
import {
  confirmPasswordRecovery,
  prelogin,
  signIn,
  signUp,
  type FieldErrors,
  type SignInResponse,
  type SignUpResponse,
} from "@lib/api/auth-api";
import { isPasswordResetRequired } from "@lib/api/api-errors";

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

// ---------------------------------------------------------------------------------------------
// Sign in
// ---------------------------------------------------------------------------------------------

export interface SignInInput {
  identifier: string;
  password: string;
  easySignIn?: boolean;
}

export type SignInOutcome =
  | { status: "signed-in" }
  | { status: "email-not-verified"; email: string }
  /** Legacy account: it has to set a new password with an emailed code first. */
  | { status: "password-reset-required" }
  | { status: "rejected"; message: string };

export function interpretSignInResponse(body: SignInResponse): SignInOutcome {
  if (body.success === true && !body.error) {
    return { status: "signed-in" };
  }
  if (body.code === "EMAIL_NOT_VERIFIED" && body.email) {
    return { status: "email-not-verified", email: body.email };
  }
  if (isPasswordResetRequired(body)) {
    return { status: "password-reset-required" };
  }
  return { status: "rejected", message: body.message ?? "An error occurred" };
}

/** prelogin -> derive -> sign-in. No password policy: older accounts may predate it. */
export async function signInWithPassword(
  input: SignInInput,
  onPhase?: PhaseListener,
): Promise<SignInOutcome> {
  const identifier = input.identifier.trim();

  onPhase?.("securing");
  const params = await prelogin(identifier);
  const passwordKey = await deriveSignInPasswordKey(input.password, params);

  onPhase?.("sending");
  const payload: LoginData = {
    identifier,
    passwordKey,
    ...(input.easySignIn ? { easySignIn: true } : {}),
  };
  return interpretSignInResponse(await signIn(payload));
}

// ---------------------------------------------------------------------------------------------
// Sign up
// ---------------------------------------------------------------------------------------------

export interface SignUpInput {
  username: string;
  email: string;
  password: string;
}

export type SignUpField = "username" | "email" | "password";

export type SignUpOutcome =
  | { status: "created" }
  /** The address already has a pending registration: go to the code screen. */
  | { status: "pending-registration" }
  | { status: "rejected"; fieldErrors: Partial<Record<SignUpField, string>>; message?: string };

const PENDING_REGISTRATION = "There's already a pending registration for this email";

/** Joins the API's per-field messages, one per line. */
function joinErrors(properties: FieldErrors | undefined, ...names: string[]): string | undefined {
  const messages = names.flatMap((name) => properties?.[name]?.errors ?? []);
  return messages.length > 0 ? messages.join(".\n") : undefined;
}

export function interpretSignUpResponse(body: SignUpResponse): SignUpOutcome {
  if (body.success === true) {
    return { status: "created" };
  }
  if (body.error === PENDING_REGISTRATION) {
    return { status: "pending-registration" };
  }

  const fieldErrors: Partial<Record<SignUpField, string>> = {};
  const username = joinErrors(body.properties, "username");
  const email = joinErrors(body.properties, "email");
  // The password travels as a derived key: any complaint about it is a client bug, not advice.
  const password = joinErrors(body.properties, "passwordKey", "passwordSalt", "passwordIterations");
  if (username) fieldErrors.username = username;
  if (email) fieldErrors.email = email;
  if (password) fieldErrors.password = password;

  const message = typeof body.error === "string" ? (body.message ?? body.error) : body.message;
  return { status: "rejected", fieldErrors, message };
}

/** policy -> derive (new salt) -> sign-up. */
export async function signUpWithPassword(
  input: SignUpInput,
  onPhase?: PhaseListener,
): Promise<SignUpOutcome> {
  assertAcceptablePassword(input.password);

  onPhase?.("securing");
  const setup = await derivePasswordSetup(input.password);

  onPhase?.("sending");
  const payload: SignUpData = {
    username: input.username.trim(),
    email: input.email.trim(),
    passwordKey: setup.passwordKey,
    passwordSalt: setup.passwordSalt,
    passwordIterations: setup.passwordIterations,
  };
  return interpretSignUpResponse(await signUp(payload));
}

// ---------------------------------------------------------------------------------------------
// Reset password (with the emailed code)
// ---------------------------------------------------------------------------------------------

export interface ResetPasswordInput {
  identifier: string;
  code: string;
  password: string;
}

/** policy -> derive (new salt) -> reset-password. Failures are thrown as `ApiClientError`. */
export async function resetPasswordWithCode(
  input: ResetPasswordInput,
  onPhase?: PhaseListener,
): Promise<void> {
  assertAcceptablePassword(input.password);

  onPhase?.("securing");
  const setup = await derivePasswordSetup(input.password);

  onPhase?.("sending");
  const payload: ConfirmRecoveryData = {
    identifier: input.identifier.trim(),
    code: input.code,
    newPasswordKey: setup.passwordKey,
    newPasswordSalt: setup.passwordSalt,
    newPasswordIterations: setup.passwordIterations,
  };
  await confirmPasswordRecovery(payload);
}
