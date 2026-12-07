/**
 * Requests of the admin setup, sign-in and password screens.
 *
 * The API never sees a password: every request that sets or proves one carries the key derived
 * in the browser (see `@mantinebuilder/shared/auth`). Payload types come from the shared schemas, so
 * a field the server does not accept does not compile.
 */

import type { PreloginResponse } from "@mantinebuilder/shared/auth";
import type {
  AdminChangePasswordData,
  AdminConfirmEmailData,
  AdminForgotPasswordData,
  AdminLoginData,
  AdminPreloginData,
  AdminResetPasswordData,
  AdminSetupData,
} from "@mantinebuilder/shared/schemas";
import { apiPost } from "./api-client";

/** Validation errors the API groups by field name. */
export type FieldErrors = Record<string, { errors?: string[] } | undefined>;

/** Body of an `/admin/auth/setup` answer. Failures come back as a body, not as a thrown error. */
export interface AdminSetupResponse {
  success?: boolean;
  error?: boolean;
  message?: string;
  properties?: FieldErrors;
}

/** KDF parameters needed to derive the key of the admin's existing password. */
export function adminPrelogin(email: string): Promise<PreloginResponse> {
  const payload: AdminPreloginData = { email };
  return apiPost<PreloginResponse>("/admin/auth/prelogin", payload);
}

export function adminSignIn(payload: AdminLoginData): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>("/admin/auth/sign-in", payload);
}

export function adminSetup(payload: AdminSetupData): Promise<AdminSetupResponse> {
  return apiPost<AdminSetupResponse>("/admin/auth/setup", payload, { returnError: true });
}

export function confirmAdminSetup(payload: AdminConfirmEmailData): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>("/admin/auth/setup/confirm", payload);
}

export function requestAdminRecovery(email: string): Promise<{ success: boolean }> {
  const payload: AdminForgotPasswordData = { email };
  return apiPost<{ success: boolean }>("/admin/auth/forgot-password", payload);
}

export function resetAdminPassword(payload: AdminResetPasswordData): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>("/admin/auth/reset-password", payload);
}

export function changeAdminPassword(
  payload: AdminChangePasswordData,
): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>("/admin/auth/change-password", payload);
}
