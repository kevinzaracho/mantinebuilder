import { getDb } from "../../src/db/client";
import { createId } from "../../src/db/ids";
import { user } from "../../src/db/schema";
import { COOKIE_NAMES } from "../../src/lib/cookies";
import { issueSession } from "../../src/lib/sessions";
import type { Harness } from "../helpers/harness";
import type { TestClient } from "../helpers/client";

/** Inserts a user (no password needed for these routes) and signs the client in. */
export async function signedInUser(
  harness: Harness,
  client: TestClient,
): Promise<{ id: string; email: string }> {
  const db = getDb(harness.env);
  const id = createId();
  const email = `${id}@mantinebuilder.test`;
  await db.insert(user).values({
    id,
    username: `u${id.slice(-12)}`,
    email,
    passwordHash: "not-used-in-these-tests",
    passwordAlgo: "pbkdf2c-hmac",
  });
  const { token } = await issueSession(db, { userId: id, userAgent: "vitest" });
  client.cookies.set(COOKIE_NAMES.session, token);
  return { id, email };
}

/** Bytes that start with the PNG magic number, padded to a small size. */
export function pngBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return bytes;
}

export function jpegBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return bytes;
}

export function webpBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set(new TextEncoder().encode("RIFF"), 0);
  bytes.set(new TextEncoder().encode("WEBP"), 8);
  return bytes;
}

export function avatarForm(bytes: Uint8Array, name: string, type: string): FormData {
  const form = new FormData();
  form.append("avatar", new File([bytes], name, { type }));
  return form;
}
