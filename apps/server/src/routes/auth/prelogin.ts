import { treeifyError } from "zod";
import { PreloginSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { parseWith, readJsonBody } from "../../lib/http";
import { preloginParams } from "../../lib/passwords";
import { enforceRateLimit } from "../../lib/rate-limit";
import type { AppContext } from "../../env";
import { findActiveUserByIdentifier } from "./shared";

/**
 * POST /api/auth/prelogin
 * Returns the KDF parameters the browser needs to derive the password key. Unknown and
 * legacy identifiers get the same shape with a fake salt (no account enumeration).
 */
export async function prelogin(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStandard");
  if (limited) {
    return limited;
  }

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid request body" }, 400);
  }

  const parsed = parseWith(PreloginSchema, body);
  if (!parsed.success) {
    return c.json(
      { error: true, message: "Validation failed", details: treeifyError(parsed.error) },
      400,
    );
  }

  const identifier = parsed.data.email ?? parsed.data.identifier ?? "";
  const account = await findActiveUserByIdentifier(getDb(c.env), identifier);
  const params = await preloginParams(account, identifier, c.env.PASSWORD_PEPPER);
  return c.json(params, 200);
}
