import { AVATAR_MAX_BYTES, AVATAR_SIZE, type SourceRect } from "./avatar-crop";

/** Loads a picked file (object URL) so it can be drawn on a canvas. */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The selected image could not be read."));
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Draws the crop square at AVATAR_SIZE x AVATAR_SIZE and encodes it as WebP. Browsers without
 * WebP encoding return PNG from toBlob, which is accepted too, so PNG is the fallback.
 */
export async function renderAvatarBlob(source: CanvasImageSource, rect: SourceRect): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("This browser cannot resize images.");
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, rect.x, rect.y, rect.size, rect.size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);

  const webp = await canvasToBlob(canvas, "image/webp", 0.9);
  const blob = webp?.type === "image/webp" ? webp : await canvasToBlob(canvas, "image/png");
  if (!blob) {
    throw new Error("The avatar could not be encoded.");
  }
  if (blob.size > AVATAR_MAX_BYTES) {
    throw new Error("The avatar is larger than 1 MB.");
  }
  return blob;
}
