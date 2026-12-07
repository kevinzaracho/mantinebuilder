import type { Hono } from "hono";
import { z } from "zod";
import { EmailSchema } from "@shared/schemas/auth";
import { getDb } from "../../db/client";
import { createId } from "../../db/ids";
import { proWaitlist } from "../../db/schema";
import type { AppContext, AppEnv } from "../../env";
import { readJsonBody } from "../../lib/http";
import { enforceRateLimit } from "../../lib/rate-limit";
import { getAuth } from "../../lib/sessions";

/** Where the sign-up form was shown: lowercase words, dots, dashes or underscores. */
const SOURCE_PATTERN = /^[a-z0-9._-]{1,40}$/;
const DEFAULT_SOURCE = "unknown";

const waitlistSchema = z.object({
  email: z.string().max(254),
  source: z.string().regex(SOURCE_PATTERN).optional(),
});

/**
 * POST /api/plans/waitlist: "tell me when Pro is available". Anyone may join, signed in or not.
 * The answer is the same whether the email is new or already listed, so the endpoint does not reveal
 * who has joined.
 */
export function registerWaitlistRoute(app: Hono<AppEnv>): void {
  app.post("/api/plans/waitlist", (c) => handleWaitlist(c));
}

export async function handleWaitlist(c: AppContext): Promise<Response> {
  const limited = await enforceRateLimit(c, "authStandard");
  if (limited) return limited;

  const body = await readJsonBody(c);
  if (body === undefined) {
    return c.json({ error: true, message: "Invalid JSON" }, 400);
  }
  const parsed = waitlistSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: true, code: "INVALID_REQUEST", message: "Invalid request" }, 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (!EmailSchema.safeParse(email).success) {
    return c.json(
      { error: true, code: "INVALID_EMAIL", message: "Enter a valid email address." },
      400,
    );
  }

  const auth = await getAuth(c);
  await getDb(c.env)
    .insert(proWaitlist)
    .values({
      id: createId(),
      email,
      userId: auth.authenticated ? auth.userId : null,
      source: parsed.data.source ?? DEFAULT_SOURCE,
    })
    .onConflictDoNothing({ target: proWaitlist.email });

  return c.json({ ok: true }, 200);
}
