import type { Env } from "../env";

/** Upload limit for avatars (1 MB). The client resizes to 256x256 before uploading. */
export const AVATAR_MAX_BYTES = 1_024 * 1_024;

export const AVATAR_CONTENT_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export type AvatarContentType = (typeof AVATAR_CONTENT_TYPES)[number];

const EXTENSIONS: Record<AvatarContentType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function avatarExtension(contentType: AvatarContentType): string {
  return EXTENSIONS[contentType];
}

/** R2 object key for an avatar filename such as "<id>.png". */
export function avatarR2Key(filename: string): string {
  return `avatars/${filename}`;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}

/**
 * Detects the image type from magic bytes. The client-supplied Content-Type is never trusted.
 */
export function detectImageType(bytes: Uint8Array): AvatarContentType | null {
  const isPng =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (isPng) {
    return "image/png";
  }

  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isJpeg) {
    return "image/jpeg";
  }

  const isWebp =
    bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP";
  if (isWebp) {
    return "image/webp";
  }

  return null;
}

/**
 * Public URL of an avatar: `${PUBLIC_API_URL}/api/files/avatars/<key>`, or a relative path when
 * PUBLIC_API_URL is empty (the frontends proxy /api in local development).
 */
export function avatarPublicUrl(
  env: Pick<Env, "PUBLIC_API_URL">,
  filename: string | null | undefined,
): string | null {
  if (!filename) {
    return null;
  }
  const base = (env.PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  return `${base}/api/files/avatars/${filename}`;
}
