import { z } from "zod";
import {
  EmailSchema,
  PasswordIterationsSchema,
  PasswordKeySchema,
  PasswordSaltSchema,
  UsernameSchema,
  VerificationCodeSchema,
} from "./auth";

/**
 * Admin setup request schema (first admin creation)
 */
export const AdminSetupSchema = z.object({
  username: UsernameSchema,
  email: EmailSchema,
  passwordKey: PasswordKeySchema,
  passwordSalt: PasswordSaltSchema,
  passwordIterations: PasswordIterationsSchema,
});

export type AdminSetupData = z.infer<typeof AdminSetupSchema>;

/**
 * Admin prelogin request schema (returns KDF parameters for the admin password)
 */
export const AdminPreloginSchema = z.object({
  email: EmailSchema,
});

export type AdminPreloginData = z.infer<typeof AdminPreloginSchema>;

/**
 * Admin login request schema
 */
export const AdminLoginSchema = z.object({
  email: EmailSchema,
  passwordKey: PasswordKeySchema,
});

export type AdminLoginData = z.infer<typeof AdminLoginSchema>;

/**
 * Admin email confirmation schema (setup flow)
 */
export const AdminConfirmEmailSchema = z.object({
  email: EmailSchema,
  code: VerificationCodeSchema,
});

export type AdminConfirmEmailData = z.infer<typeof AdminConfirmEmailSchema>;

/**
 * Admin resend verification code schema
 */
export const AdminResendCodeSchema = z.object({
  email: EmailSchema,
});

export type AdminResendCodeData = z.infer<typeof AdminResendCodeSchema>;

/**
 * Admin forgot password schema
 */
export const AdminForgotPasswordSchema = z.object({
  email: EmailSchema,
});

export type AdminForgotPasswordData = z.infer<typeof AdminForgotPasswordSchema>;

/**
 * Admin reset password schema
 */
export const AdminResetPasswordSchema = z.object({
  email: EmailSchema,
  code: VerificationCodeSchema,
  newPasswordKey: PasswordKeySchema,
  newPasswordSalt: PasswordSaltSchema,
  newPasswordIterations: PasswordIterationsSchema,
});

export type AdminResetPasswordData = z.infer<typeof AdminResetPasswordSchema>;

/**
 * Admin change password schema (requires current password)
 */
export const AdminChangePasswordSchema = z.object({
  currentPasswordKey: PasswordKeySchema,
  newPasswordKey: PasswordKeySchema,
  newPasswordSalt: PasswordSaltSchema,
  newPasswordIterations: PasswordIterationsSchema,
});

export type AdminChangePasswordData = z.infer<typeof AdminChangePasswordSchema>;
