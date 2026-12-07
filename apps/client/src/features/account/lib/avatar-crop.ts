/** Avatars are stored at this size. The API rejects uploads over AVATAR_MAX_BYTES. */
export const AVATAR_SIZE = 256;
export const AVATAR_MAX_BYTES = 1024 * 1024;

/**
 * Crop state from the cropper. `zoom` is 1 (the largest square that fits) up to MAX_AVATAR_ZOOM.
 * `offsetX` and `offsetY` run from -1 to 1 across the slack the zoom leaves on each axis: 0 is
 * centred, -1 and 1 are the image edges.
 */
export interface AvatarCrop {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export const MAX_AVATAR_ZOOM = 3;

export const DEFAULT_AVATAR_CROP: AvatarCrop = { zoom: 1, offsetX: 0, offsetY: 0 };

/** A square in source-image pixels. */
export interface SourceRect {
  x: number;
  y: number;
  size: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Square region of the source image that becomes the avatar. The zoom picks the square's size;
 * the offsets move it inside the slack on each axis (the long side of a non-square image).
 */
export function cropSourceRect(
  imageWidth: number,
  imageHeight: number,
  crop: AvatarCrop,
): SourceRect {
  const zoom = clamp(crop.zoom, 1, MAX_AVATAR_ZOOM);
  const size = Math.min(imageWidth, imageHeight) / zoom;
  const slackX = imageWidth - size;
  const slackY = imageHeight - size;
  return {
    x: slackX / 2 + clamp(crop.offsetX, -1, 1) * (slackX / 2),
    y: slackY / 2 + clamp(crop.offsetY, -1, 1) * (slackY / 2),
    size,
  };
}

/** Keeps the offsets inside [-1, 1] after the zoom or the image changes. */
export function clampAvatarCrop(crop: AvatarCrop): AvatarCrop {
  return {
    zoom: clamp(crop.zoom, 1, MAX_AVATAR_ZOOM),
    offsetX: clamp(crop.offsetX, -1, 1),
    offsetY: clamp(crop.offsetY, -1, 1),
  };
}
