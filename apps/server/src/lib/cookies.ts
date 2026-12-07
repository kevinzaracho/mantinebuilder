import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { CookieOptions } from "hono/utils/cookie";
import type { AppContext, Env } from "../env";

/** Same cookie names as the Node server. */
export const COOKIE_NAMES = {
  session: "session",
  easySignIn: "easySignIn",
  adminSession: "admin_session",
} as const;

type SameSite = "Strict" | "Lax" | "None";

function sameSiteFrom(value: string | undefined): SameSite {
  if (value === "Strict" || value === "None") {
    return value;
  }
  return "Lax";
}

/** Attributes shared by every cookie this API sets (path, httpOnly, secure, sameSite). */
function baseOptions(env: Env, domain: string | undefined): CookieOptions {
  const options: CookieOptions = {
    path: "/",
    httpOnly: true,
    secure: env.COOKIE_SECURE !== "false",
    sameSite: sameSiteFrom(env.COOKIE_SAMESITE),
  };
  if (domain) {
    options.domain = domain;
  }
  return options;
}

export function setSessionCookie(c: AppContext, token: string, expiresAt: Date): void {
  const domain = c.env.SESSION_COOKIE_DOMAIN ?? c.env.COOKIE_DOMAIN;
  setCookie(c, COOKIE_NAMES.session, token, { ...baseOptions(c.env, domain), expires: expiresAt });
}

export function clearSessionCookie(c: AppContext): void {
  const domain = c.env.SESSION_COOKIE_DOMAIN ?? c.env.COOKIE_DOMAIN;
  deleteCookie(c, COOKIE_NAMES.session, baseOptions(c.env, domain));
}

export function setEasySignInCookie(
  c: AppContext,
  token: string,
  expiresAt: Date,
  maxAgeSeconds: number,
): void {
  const domain = c.env.EASY_SIGNIN_COOKIE_DOMAIN ?? c.env.COOKIE_DOMAIN;
  setCookie(c, COOKIE_NAMES.easySignIn, token, {
    ...baseOptions(c.env, domain),
    expires: expiresAt,
    maxAge: maxAgeSeconds,
  });
}

export function setAdminSessionCookie(c: AppContext, token: string, expiresAt: Date): void {
  const domain = c.env.ADMIN_COOKIE_DOMAIN ?? c.env.COOKIE_DOMAIN;
  setCookie(c, COOKIE_NAMES.adminSession, token, {
    ...baseOptions(c.env, domain),
    expires: expiresAt,
  });
}

export function clearAdminSessionCookie(c: AppContext): void {
  const domain = c.env.ADMIN_COOKIE_DOMAIN ?? c.env.COOKIE_DOMAIN;
  deleteCookie(c, COOKIE_NAMES.adminSession, baseOptions(c.env, domain));
}

/** Returns the cookie value, or undefined when the cookie is missing or empty. */
export function readCookie(c: AppContext, name: string): string | undefined {
  const value = getCookie(c, name);
  return value && value.length > 0 ? value : undefined;
}
