/**
 * Duration constants used throughout the application
 *
 * Centralizes all time-related magic numbers for consistency
 * and easier maintenance.
 */

// ============================================
// MILLISECONDS
// ============================================

/** One second in milliseconds */
export const SECOND_MS = 1_000;

/** One minute in milliseconds */
export const MINUTE_MS = 60 * SECOND_MS;

/** One hour in milliseconds */
export const HOUR_MS = 60 * MINUTE_MS;

/** One day in milliseconds */
export const DAY_MS = 24 * HOUR_MS;

/** One week in milliseconds */
export const WEEK_MS = 7 * DAY_MS;

// ============================================
// SECONDS
// ============================================

/** One minute in seconds */
export const MINUTE_SECONDS = 60;

/** One hour in seconds */
export const HOUR_SECONDS = 60 * MINUTE_SECONDS;

/** One day in seconds */
export const DAY_SECONDS = 24 * HOUR_SECONDS;

/** One week in seconds */
export const WEEK_SECONDS = 7 * DAY_SECONDS;

// ============================================
// SESSION DURATIONS
// ============================================

/** Session cookie duration: 7 days in milliseconds */
export const SESSION_DURATION_MS = 7 * DAY_MS;

/** Session cookie duration: 7 days in seconds */
export const SESSION_DURATION_SECONDS = 7 * DAY_SECONDS;

/** Easy sign-in cookie duration: 30 days in milliseconds */
export const EASY_SIGNIN_DURATION_MS = 30 * DAY_MS;

/** Easy sign-in cookie duration: 30 days in seconds */
export const EASY_SIGNIN_DURATION_SECONDS = 30 * DAY_SECONDS;

// ============================================
// VERIFICATION CODES
// ============================================

/** Email verification code expiry: 10 minutes in milliseconds */
export const VERIFICATION_CODE_EXPIRY_MS = 10 * MINUTE_MS;

/** Password recovery code expiry: 15 minutes in milliseconds */
export const RECOVERY_CODE_EXPIRY_MS = 15 * MINUTE_MS;

/** Minimum time between verification email resends: 10 minutes in milliseconds */
export const VERIFICATION_RESEND_COOLDOWN_MS = 10 * MINUTE_MS;

/** Maximum number of verification email resends allowed */
export const VERIFICATION_MAX_RESEND_ATTEMPTS = 3;

// ============================================
// POLLING & REFRESH INTERVALS
// ============================================

/** Auth check polling interval: 5 minutes in milliseconds */
export const AUTH_CHECK_INTERVAL_MS = 5 * MINUTE_MS;

/** Presigned URL expiry for avatars: 7 days in seconds */
export const AVATAR_PRESIGNED_URL_EXPIRY_SECONDS = 7 * DAY_SECONDS;

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Get expiration date from now + duration
 */
export function getExpirationDate(durationMs: number): Date {
  return new Date(Date.now() + durationMs);
}

/**
 * Check if a date has expired
 */
export function isExpired(date: Date): boolean {
  return date.getTime() <= Date.now();
}
