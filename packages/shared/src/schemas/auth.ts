import { z } from "zod";
import { evaluatePassword, MIN_PASSWORD_LENGTH } from "../auth/password-strength";

/**
 * Plain-password policy for forms, run before the key is derived. The API never sees the
 * password, so the rules live in `@mantinebuilder/shared/auth` (see password-strength.ts).
 */
export const PasswordSchema = z.string().refine((value) => evaluatePassword(value).accepted, {
  message: `Use at least ${MIN_PASSWORD_LENGTH} characters, mixing letters, numbers and symbols`,
});

/**
 * Derived password key sent by the client: base64url of 32 bytes (43 characters).
 * See packages/shared/src/auth/kdf.ts.
 */
export const PasswordKeySchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Invalid password key");

/** Password salt: base64url of 16 bytes (22 characters). */
export const PasswordSaltSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/, "Invalid password salt");

/** PBKDF2 iteration count chosen by the client. Lower bound guards against accidental weak values. */
export const PasswordIterationsSchema = z.number().int().min(10_000).max(10_000_000);

/**
 * Username validation schema
 * Requirements:
 * - 3-30 characters
 * - Only alphanumeric characters and underscores
 */
export const UsernameSchema = z
  .string()
  .min(3)
  .max(30)
  .regex(/^[a-zA-Z0-9_]+$/, "Only alphanumeric characters and underscores are allowed");

/**
 * Email validation schema using Zod's email validator
 */
export const EmailSchema = z.email();

/**
 * Email or Username validation schema
 * Accepts either a valid email or a valid username (3-30 chars, alphanumeric + underscore)
 */
export const EmailOrUsernameSchema = z.string().min(3).max(254);

/**
 * 6-digit code validation schema (for confirmation/recovery codes)
 */
export const VerificationCodeSchema = z.string().length(6);

/**
 * Prelogin request schema. Returns the KDF parameters needed to derive the password key.
 * Accepts `email` (the documented shape) or `identifier` (email or username, as used by sign-in).
 */
export const PreloginSchema = z
  .object({
    email: EmailOrUsernameSchema.optional(),
    identifier: EmailOrUsernameSchema.optional(),
  })
  .refine((payload) => payload.email !== undefined || payload.identifier !== undefined, {
    message: "Email or identifier is required",
  });

export type PreloginData = z.infer<typeof PreloginSchema>;

/**
 * Login request schema
 * - Accepts email OR username as identifier
 * - passwordKey is the derived key from /prelogin parameters
 */
export const LoginSchema = z.object({
  identifier: EmailOrUsernameSchema,
  passwordKey: PasswordKeySchema,
  easySignIn: z.boolean().optional(),
});

export type LoginData = z.infer<typeof LoginSchema>;

/**
 * Sign up request schema
 */
export const SignUpSchema = z.object({
  username: UsernameSchema,
  email: EmailSchema,
  passwordKey: PasswordKeySchema,
  passwordSalt: PasswordSaltSchema,
  passwordIterations: PasswordIterationsSchema,
});

export type SignUpData = z.infer<typeof SignUpSchema>;

/**
 * Confirm sign up request schema
 */
export const ConfirmSignUpSchema = z.object({
  email: EmailSchema,
  code: VerificationCodeSchema,
});

export type ConfirmSignUpData = z.infer<typeof ConfirmSignUpSchema>;

/**
 * Resend confirmation code request schema
 */
export const ResendCodeSchema = z.object({
  email: EmailSchema,
});

export type ResendCodeData = z.infer<typeof ResendCodeSchema>;

/**
 * Recovery email request schema
 * Accepts email OR username as identifier
 */
export const RecoveryEmailSchema = z.object({
  identifier: EmailOrUsernameSchema,
});

export type RecoveryEmailData = z.infer<typeof RecoveryEmailSchema>;

/**
 * Confirm recovery (reset password) request schema.
 * Accepts `identifier` (email or username, as the frontends send it) or `email`.
 */
export const ConfirmRecoverySchema = z
  .object({
    identifier: EmailOrUsernameSchema.optional(),
    email: EmailOrUsernameSchema.optional(),
    code: VerificationCodeSchema,
    newPasswordKey: PasswordKeySchema,
    newPasswordSalt: PasswordSaltSchema,
    newPasswordIterations: PasswordIterationsSchema,
  })
  .refine((payload) => payload.identifier !== undefined || payload.email !== undefined, {
    message: "Email or identifier is required",
  });

export type ConfirmRecoveryData = z.infer<typeof ConfirmRecoverySchema>;

// ===========================================
// Change Password schemas
// ===========================================

/**
 * Change password request schema
 */
export const ChangePasswordSchema = z.object({
  currentPasswordKey: PasswordKeySchema,
  newPasswordKey: PasswordKeySchema,
  newPasswordSalt: PasswordSaltSchema,
  newPasswordIterations: PasswordIterationsSchema,
  revokeOtherSessions: z.boolean().optional().default(false),
});

export type ChangePasswordData = z.infer<typeof ChangePasswordSchema>;

// ===========================================
// Change Username schemas
// ===========================================

/**
 * Change username request schema
 */
export const ChangeUsernameSchema = z.object({
  newUsername: UsernameSchema,
  passwordKey: PasswordKeySchema,
});

export type ChangeUsernameData = z.infer<typeof ChangeUsernameSchema>;

// ===========================================
// Change Email schemas
// ===========================================

/**
 * Change email request schema (step 1: request change)
 */
export const ChangeEmailRequestSchema = z.object({
  newEmail: EmailSchema,
  passwordKey: PasswordKeySchema,
});

export type ChangeEmailRequestData = z.infer<typeof ChangeEmailRequestSchema>;

/**
 * Change email confirm schema (step 2: verify code)
 */
export const ChangeEmailConfirmSchema = z.object({
  code: VerificationCodeSchema,
});

export type ChangeEmailConfirmData = z.infer<typeof ChangeEmailConfirmSchema>;

// ===========================================
// Delete Account schemas
// ===========================================

/**
 * Delete account request schema
 */
export const DeleteAccountSchema = z.object({
  passwordKey: PasswordKeySchema,
  confirmText: z.literal("DELETE"),
});

export type DeleteAccountData = z.infer<typeof DeleteAccountSchema>;

// ===========================================
// Session management schemas
// ===========================================

/**
 * Revoke session request schema
 */
export const RevokeSessionSchema = z.object({
  sessionId: z.cuid(),
});

export type RevokeSessionData = z.infer<typeof RevokeSessionSchema>;

// ===========================================
// Easy Sign-In schemas
// ===========================================

/**
 * Remove Easy Sign-In token request schema
 */
export const RemoveEasySignInSchema = z.object({
  tokenId: z.cuid(),
});

export type RemoveEasySignInData = z.infer<typeof RemoveEasySignInSchema>;

/**
 * Easy Sign-In use request schema
 */
export const EasySignInUseSchema = z.object({
  username: z.string(),
});

export type EasySignInUseData = z.infer<typeof EasySignInUseSchema>;
