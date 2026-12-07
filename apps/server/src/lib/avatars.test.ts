import { describe, expect, it } from "vite-plus/test";
import { avatarPublicUrl, avatarR2Key, detectImageType } from "./avatars";

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const WEBP = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50,
]);

describe("detectImageType", () => {
  it("recognises PNG, JPEG and WEBP by magic bytes", () => {
    expect(detectImageType(PNG)).toBe("image/png");
    expect(detectImageType(JPEG)).toBe("image/jpeg");
    expect(detectImageType(WEBP)).toBe("image/webp");
  });

  it("rejects other content, even when it is short or truncated", () => {
    expect(detectImageType(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(detectImageType(PNG.slice(0, 4))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});

describe("avatar urls and keys", () => {
  it("stores avatars under avatars/<filename> in R2", () => {
    expect(avatarR2Key("cabc123.png")).toBe("avatars/cabc123.png");
  });

  it("builds a relative URL when PUBLIC_API_URL is empty", () => {
    expect(avatarPublicUrl({ PUBLIC_API_URL: "" }, "cabc123.png")).toBe(
      "/api/files/avatars/cabc123.png",
    );
  });

  it("prefixes PUBLIC_API_URL without a trailing slash", () => {
    expect(avatarPublicUrl({ PUBLIC_API_URL: "https://api.example.test/" }, "a.webp")).toBe(
      "https://api.example.test/api/files/avatars/a.webp",
    );
  });

  it("returns null when the user has no avatar", () => {
    expect(avatarPublicUrl({ PUBLIC_API_URL: "" }, null)).toBeNull();
  });
});
