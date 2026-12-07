import { eq } from "drizzle-orm";
import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { aiUsage, user } from "../../src/db/schema";
import type { Harness } from "../helpers/harness";

/** Sets the stored plan of a user ("free" or "pro"). */
export async function setPlan(harness: Harness, userId: string, plan: string): Promise<void> {
  await getDb(harness.env).update(user).set({ plan }).where(eq(user.id, userId));
}

/** Inserts one AI usage row at `createdAt` (the proxy writes these; tests seed them directly). */
export async function seedAiUsage(
  harness: Harness,
  input: { userId: string; createdAt: Date; inputTokens?: number; outputTokens?: number },
): Promise<void> {
  await getDb(harness.env)
    .insert(aiUsage)
    .values({
      id: createId(),
      userId: input.userId,
      projectId: null,
      feature: "test",
      inputTokens: input.inputTokens ?? 0,
      outputTokens: input.outputTokens ?? 0,
      createdAt: input.createdAt,
    });
}
