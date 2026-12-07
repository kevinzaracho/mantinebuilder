import { describe, expect, it } from "vite-plus/test";
import {
  constantTimeEqual,
  randomDigits,
  randomToken,
  sha256Base64Url,
  hmacSha256Base64Url,
} from "./crypto";

describe("sha256Base64Url", () => {
  it("matches the known SHA-256 of 'abc' in base64url", async () => {
    // hex ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
    expect(await sha256Base64Url("abc")).toBe("ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0");
  });
});

describe("hmacSha256Base64Url", () => {
  it("matches the RFC 4231 test case 2 HMAC-SHA256 in base64url", async () => {
    // HMAC-SHA256("Jefe", "what do ya want for nothing?")
    // hex 5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843
    expect(await hmacSha256Base64Url("Jefe", "what do ya want for nothing?")).toBe(
      "W9zBRr9gdU5qBCQmCJV1x1oAPwidJzmDnexYuWTsOEM",
    );
  });
});

describe("randomToken", () => {
  it("encodes the requested number of bytes as base64url", () => {
    const token = randomToken(32);

    expect(token).toHaveLength(43);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(randomToken(32)).not.toBe(token);
  });
});

describe("randomDigits", () => {
  it("returns only decimal digits of the requested length", () => {
    for (let index = 0; index < 200; index += 1) {
      expect(randomDigits(6)).toMatch(/^\d{6}$/);
    }
  });
});

describe("constantTimeEqual", () => {
  it("is true only for identical strings", () => {
    expect(constantTimeEqual("abcd", "abcd")).toBe(true);
    expect(constantTimeEqual("abcd", "abce")).toBe(false);
    expect(constantTimeEqual("abcd", "abc")).toBe(false);
    expect(constantTimeEqual("", "")).toBe(true);
  });
});
