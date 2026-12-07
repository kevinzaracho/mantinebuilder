import { describe, expect, it } from "vite-plus/test";
import { PASSWORD_KDF } from "@shared/auth/kdf";
import { fakeSaltFor, hashPasswordKey, preloginParams, verifyPasswordKey } from "./passwords";

const PEPPER = "unit-test-pepper";
const KEY = "a".repeat(43);

describe("hashPasswordKey and verifyPasswordKey", () => {
  it("stores a 43-character HMAC that verifies only with the same key and pepper", async () => {
    const stored = await hashPasswordKey(KEY, PEPPER);

    expect(stored).toHaveLength(43);
    expect(await verifyPasswordKey(KEY, stored, PEPPER)).toBe(true);
    expect(await verifyPasswordKey("b".repeat(43), stored, PEPPER)).toBe(false);
    expect(await verifyPasswordKey(KEY, stored, "another-pepper")).toBe(false);
  });
});

describe("fakeSaltFor", () => {
  it("is deterministic, 22 characters long, and depends on the identifier and pepper", async () => {
    const salt = await fakeSaltFor("someone@mantinebuilder.test", PEPPER);

    expect(salt).toHaveLength(22);
    expect(await fakeSaltFor("someone@mantinebuilder.test", PEPPER)).toBe(salt);
    expect(await fakeSaltFor("other@mantinebuilder.test", PEPPER)).not.toBe(salt);
    expect(await fakeSaltFor("someone@mantinebuilder.test", "other-pepper")).not.toBe(salt);
  });
});

describe("preloginParams", () => {
  const stored = {
    passwordAlgo: "pbkdf2c-hmac",
    passwordSalt: "B".repeat(22),
    passwordIterations: 12_345,
  };

  it("returns the stored salt and iterations for a current account", async () => {
    expect(await preloginParams(stored, "x@mantinebuilder.test", PEPPER)).toEqual({
      algorithm: PASSWORD_KDF.algorithm,
      iterations: 12_345,
      salt: "B".repeat(22),
    });
  });

  it("returns a fake salt with default iterations for unknown identifiers", async () => {
    const params = await preloginParams(undefined, "nobody@mantinebuilder.test", PEPPER);

    expect(params.iterations).toBe(PASSWORD_KDF.iterations);
    expect(params.salt).toBe(await fakeSaltFor("nobody@mantinebuilder.test", PEPPER));
  });

  it("returns the same shape with a fake salt for legacy bcrypt accounts", async () => {
    const legacy = { passwordAlgo: "bcrypt-legacy", passwordSalt: null, passwordIterations: null };
    const params = await preloginParams(legacy, "old@mantinebuilder.test", PEPPER);

    expect(params.iterations).toBe(PASSWORD_KDF.iterations);
    expect(params.salt).toBe(await fakeSaltFor("old@mantinebuilder.test", PEPPER));
  });
});
