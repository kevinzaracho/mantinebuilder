import { describe, expect, it } from "vite-plus/test";
import { base64UrlDecode, base64UrlEncode } from "./encoding";
import {
  PASSWORD_KEY_BYTES,
  PASSWORD_SALT_BYTES,
  derivePasswordKey,
  derivePbkdf2Sha256,
  generateSalt,
} from "./kdf";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const encoder = new TextEncoder();

/** Low iteration count keeps the suite fast; production uses PASSWORD_KDF.iterations. */
const TEST_ITERATIONS = 1_000;

describe("base64url helpers", () => {
  it("round-trips bytes without padding or unsafe characters", () => {
    const bytes = Uint8Array.from([0, 1, 2, 250, 251, 252, 253, 254, 255]);
    const encoded = base64UrlEncode(bytes);

    expect(encoded).not.toMatch(/[+/=]/);
    expect(Array.from(base64UrlDecode(encoded))).toEqual(Array.from(bytes));
  });
});

describe("derivePbkdf2Sha256", () => {
  it("matches the RFC 7914 PBKDF2-HMAC-SHA256 vector (passwd, salt, c=1)", async () => {
    const derived = await derivePbkdf2Sha256(
      encoder.encode("passwd"),
      encoder.encode("salt"),
      1,
      32,
    );

    expect(toHex(derived)).toBe("55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc");
  });
});

describe("generateSalt", () => {
  it("returns 16 random bytes encoded as 22 base64url characters", () => {
    const salt = generateSalt();

    expect(salt).toHaveLength(22);
    expect(base64UrlDecode(salt)).toHaveLength(PASSWORD_SALT_BYTES);
  });

  it("does not repeat between calls", () => {
    expect(generateSalt()).not.toBe(generateSalt());
  });
});

describe("derivePasswordKey", () => {
  it("returns a 43-character base64url key of 32 bytes", async () => {
    const key = await derivePasswordKey("Secreto!1", generateSalt(), TEST_ITERATIONS);

    expect(key).toHaveLength(43);
    expect(base64UrlDecode(key)).toHaveLength(PASSWORD_KEY_BYTES);
  });

  it("is deterministic for the same password, salt and iterations", async () => {
    const salt = generateSalt();
    const first = await derivePasswordKey("Secreto!1", salt, TEST_ITERATIONS);
    const second = await derivePasswordKey("Secreto!1", salt, TEST_ITERATIONS);

    expect(first).toBe(second);
  });

  it("changes with the salt, the iteration count and the password", async () => {
    const salt = generateSalt();
    const base = await derivePasswordKey("Secreto!1", salt, TEST_ITERATIONS);

    expect(await derivePasswordKey("Secreto!1", generateSalt(), TEST_ITERATIONS)).not.toBe(base);
    expect(await derivePasswordKey("Secreto!1", salt, TEST_ITERATIONS + 1)).not.toBe(base);
    expect(await derivePasswordKey("Secreto!2", salt, TEST_ITERATIONS)).not.toBe(base);
  });

  it("NFKC-normalizes the password before deriving", async () => {
    const salt = generateSalt();
    const composed = "café Secreto!1";
    const decomposed = "café Secreto!1";

    expect(await derivePasswordKey(decomposed, salt, TEST_ITERATIONS)).toBe(
      await derivePasswordKey(composed, salt, TEST_ITERATIONS),
    );
  });
});
