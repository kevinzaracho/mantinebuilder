import { describe, expect, it } from "vite-plus/test";
import { evaluatePassword, MIN_PASSWORD_LENGTH } from "./password-strength";

describe("evaluatePassword", () => {
  it("has no score and no hints for an empty field", () => {
    expect(evaluatePassword("")).toEqual({ score: 0, accepted: false, hints: [] });
  });

  it("requires at least 10 characters", () => {
    const result = evaluatePassword("Ab1!xyz");
    expect(MIN_PASSWORD_LENGTH).toBe(10);
    expect(result.accepted).toBe(false);
    expect(result.hints).toContain("tooShort");
  });

  it("accepts 10 characters with three character types", () => {
    expect(evaluatePassword("MantineBuilder1!").accepted).toBe(true);
  });

  it("accepts 14 or more characters of one type", () => {
    expect(evaluatePassword("correcthorsebattery").accepted).toBe(true);
  });

  it("rejects 10 characters of two types (too guessable)", () => {
    const result = evaluatePassword("abcdefgh12");
    expect(result.accepted).toBe(false);
    expect(result.score).toBe(1);
    expect(result.hints).toEqual(expect.arrayContaining(["useLongerPassword", "mixCharacters"]));
  });

  it("rejects repeated single characters", () => {
    const result = evaluatePassword("aaaaaaaaaaaaaaaa");
    expect(result.accepted).toBe(false);
    expect(result.hints).toContain("repetitive");
  });

  it("rejects common passwords regardless of case", () => {
    const result = evaluatePassword("Password123");
    expect(result.accepted).toBe(false);
    expect(result.hints).toContain("tooCommon");
  });

  it("counts code points, so emoji count as one character each", () => {
    expect(evaluatePassword("ñandú😀😀😀😀😀😀😀😀😀").accepted).toBe(true);
    expect(evaluatePassword("😀😀😀😀😀😀😀😀😀").accepted).toBe(false);
  });

  it("gives the top score to long, varied passwords", () => {
    const weak = evaluatePassword("MantineBuilder1!");
    const strong = evaluatePassword("MantineBuilder-Strong-Passphrase-2026");
    expect(strong.score).toBe(4);
    expect(strong.score).toBeGreaterThan(weak.score);
  });
});
