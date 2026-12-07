import { describe, expect, it } from "vite-plus/test";
import { derivePasswordKey, generateSalt, PASSWORD_KDF } from "./kdf";
import { derivePasswordSetup, deriveSignInPasswordKey } from "./password-setup";

describe("derivePasswordSetup", () => {
  it("returns a fresh salt, the current iteration count and a 43-character key", async () => {
    const setup = await derivePasswordSetup("MantineBuilder1!");

    expect(setup.passwordIterations).toBe(PASSWORD_KDF.iterations);
    expect(setup.passwordSalt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(setup.passwordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(setup.passwordKey).toBe(
      await derivePasswordKey("MantineBuilder1!", setup.passwordSalt, PASSWORD_KDF.iterations),
    );
  }, 20_000);
});

describe("deriveSignInPasswordKey", () => {
  it("derives with the salt and iterations from prelogin", async () => {
    const salt = generateSalt();
    const prelogin = { algorithm: PASSWORD_KDF.algorithm, iterations: 1_000, salt } as const;

    const key = await deriveSignInPasswordKey("MantineBuilder1!", prelogin);

    expect(key).toBe(await derivePasswordKey("MantineBuilder1!", salt, 1_000));
  });

  it("refuses an unknown KDF algorithm", async () => {
    await expect(
      deriveSignInPasswordKey("MantineBuilder1!", {
        algorithm: "argon2" as typeof PASSWORD_KDF.algorithm,
        iterations: 1_000,
        salt: generateSalt(),
      }),
    ).rejects.toThrow("Unsupported password KDF");
  });
});
