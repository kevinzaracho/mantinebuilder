/**
 * Requests of the sign-in, sign-up and password recovery screens.
 *
 * The API never sees a password: every request that sets or proves one carries the key derived
 * in the browser (see `@mantinebuilder/shared/auth`). Payload types come from the shared schemas, so
 * a field the server does not accept does not compile.
 */

import type { PreloginResponse } from "@mantinebuilder/shared/auth";
import type { ConfirmRecoveryData, LoginData, SignUpData } from "@mantinebuilder/shared/schemas";
import { apiPost } from "./api-client";

/** Body of a `/auth/sign-in` answer. Failures come back as a body, not as a thrown error. */
export interface SignInResponse {
  success?: boolean;
  error?: boolean;
  code?: string;
  message?: string;
  /** Present with EMAIL_NOT_VERIFIED: the address the code was sent to. */
  email?: string;
  resendBlocked?: boolean;
}

/** Validation errors the API groups by field name. */
export type FieldErrors = Record<string, { errors?: string[] } | undefined>;

/** Body of a `/auth/sign-up` answer. */
export interface SignUpResponse {
  success?: boolean;
  /** `true`, or a message string for the "pending registration" answer. */
  error?: boolean | string;
  message?: string;
  properties?: FieldErrors;
}

/** KDF parameters needed to derive the key of an existing password. */
export function prelogin(identifier: string): Promise<PreloginResponse> {
  return apiPost<PreloginResponse>("/auth/prelogin", { identifier });
}

export function signIn(payload: LoginData): Promise<SignInResponse> {
  return apiPost<SignInResponse>("/auth/sign-in", payload, { returnError: true });
}

export function signUp(payload: SignUpData): Promise<SignUpResponse> {
  return apiPost<SignUpResponse>("/auth/sign-up", payload, { returnError: true });
}

export function requestPasswordRecovery(identifier: string): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>("/auth/forgot-password", { identifier });
}

export function confirmPasswordRecovery(
  payload: ConfirmRecoveryData,
): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>("/auth/reset-password", payload);
}
