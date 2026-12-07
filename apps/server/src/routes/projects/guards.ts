import { z, type ZodType } from "zod";
import type { ProjectRole } from "@shared/roles";
import { getDb } from "../../db/client";
import type { AppContext } from "../../env";
import { checkProjectAccess, getProjectRole } from "../../lib/access";
import { getAuth } from "../../lib/sessions";
import { type ParseResult, parseWith } from "../../lib/http";

/** Same error body as the Node server's `unauthorized()` / `forbidden()` helpers. */
export function jsonError(
  c: AppContext,
  status: 400 | 401 | 403 | 404 | 500,
  message: string,
): Response {
  return c.json({ error: true, message }, status);
}

/** Returns the authenticated user id, or a 401 response (old `withAuth`). */
export async function authenticate(
  c: AppContext,
): Promise<{ ok: true; userId: string } | { ok: false; response: Response }> {
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return { ok: false, response: jsonError(c, 401, "Unauthorized") };
  }
  return { ok: true, userId: auth.userId };
}

const INVALID_JSON_ERROR = new z.ZodError([
  { code: "custom", message: "Invalid JSON body", path: [] },
]);

type RawBody = { ok: true; value: unknown } | { ok: false };

async function rawBody(c: AppContext): Promise<RawBody> {
  try {
    return { ok: true, value: await c.req.json() };
  } catch {
    return { ok: false };
  }
}

/**
 * Parses the JSON body with a Zod schema, exactly like the Node server's `parseBody`:
 * invalid JSON yields a ZodError with the message "Invalid JSON body".
 */
export async function parseJsonBody<T extends ZodType>(
  c: AppContext,
  schema: T,
): Promise<ParseResult<T>> {
  const body = await rawBody(c);
  if (!body.ok) {
    return { success: false, error: INVALID_JSON_ERROR };
  }
  return parseWith(schema, body.value);
}

/**
 * Reads `projectId` from the JSON body (old `withProjectAuth` with projectIdSource "body").
 * A missing or non-string value yields null.
 */
async function bodyProjectId(c: AppContext): Promise<string | null> {
  const body = await rawBody(c);
  if (!body.ok || typeof body.value !== "object" || body.value === null) {
    return null;
  }
  const value = (body.value as Record<string, unknown>)["projectId"];
  return typeof value === "string" && value.length > 0 ? value : null;
}

export type BodyProjectAccess =
  | { ok: true; projectId: string; role: string }
  | { ok: false; response: Response };

/**
 * Old `withProjectAuth` / `withProjectOwner` / `withProjectEditor` for body-sourced ids.
 * Order matches the Node server: missing projectId (401), membership and role (403), then the
 * handler validates the rest of the body.
 */
export async function requireBodyProjectAccess(
  c: AppContext,
  userId: string,
  minimumRole?: ProjectRole,
): Promise<BodyProjectAccess> {
  const projectId = await bodyProjectId(c);
  if (!projectId) {
    return { ok: false, response: jsonError(c, 401, "Project ID is required") };
  }
  const access = await checkProjectAccess(getDb(c.env), userId, projectId, minimumRole);
  if (!access.allowed) {
    return { ok: false, response: jsonError(c, access.status, access.message) };
  }
  return { ok: true, projectId, role: access.role };
}

/** Membership only, for routes that take the id from the query and answer 404 to non-members. */
export async function isMember(c: AppContext, userId: string, projectId: string): Promise<boolean> {
  const role = await getProjectRole(getDb(c.env), userId, projectId);
  return role !== null;
}
