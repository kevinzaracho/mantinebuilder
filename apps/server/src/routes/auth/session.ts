import { eq } from "drizzle-orm";
import { getDb } from "../../db/client";
import { user } from "../../db/schema";
import { avatarPublicUrl } from "../../lib/avatars";
import type { AppContext } from "../../env";
import { getAuth } from "../../lib/sessions";

/** GET /api/auth/session: the signed-in user's profile. */
export async function authSession(c: AppContext): Promise<Response> {
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }

  const account = await getDb(c.env)
    .select({
      email: user.email,
      username: user.username,
      avatarFilename: user.avatarFilename,
      locale: user.locale,
    })
    .from(user)
    .where(eq(user.id, auth.userId))
    .get();

  if (!account) {
    return c.json({ error: true, message: "User not found" }, 404);
  }

  const avatarUrl = avatarPublicUrl(c.env, account.avatarFilename);
  return c.json(
    {
      email: account.email,
      username: account.username,
      locale: account.locale,
      ...(avatarUrl ? { avatarUrl } : {}),
    },
    200,
  );
}
