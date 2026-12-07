import type { Context } from "hono";
import type { ZodError, ZodType, z } from "zod";
import type { AppEnv } from "../env";

/** Parses the JSON body. Returns undefined when the body is missing, invalid, or `null`. */
export async function readJsonBody(c: Context<AppEnv>): Promise<unknown> {
  try {
    const body: unknown = await c.req.json();
    return body ?? undefined;
  } catch {
    return undefined;
  }
}

export type ParseResult<T extends ZodType> =
  | { success: true; data: z.output<T> }
  | { success: false; error: ZodError };

/** Validates a value with a Zod schema without throwing. */
export function parseWith<T extends ZodType>(schema: T, value: unknown): ParseResult<T> {
  const result = schema.safeParse(value);
  if (result.success) {
    return { success: true, data: result.data as z.output<T> };
  }
  return { success: false, error: result.error };
}
