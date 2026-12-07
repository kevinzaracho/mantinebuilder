/**
 * Prepares an attachment for the proxy: a supported image type, resized so the longest side is at
 * most AI_IMAGE_MAX_EDGE pixels, sent as base64. GIFs become their first frame (PNG).
 */

import { AI_IMAGE_MAX_EDGE } from "../ai-config";
import type { AiImage, AiImageMediaType } from "./user-message";

const ACCEPTED: Record<string, AiImageMediaType> = {
  "image/png": "image/png",
  "image/jpeg": "image/jpeg",
  "image/webp": "image/webp",
  "image/gif": "image/png",
};

export const AI_IMAGE_ACCEPT = Object.keys(ACCEPTED).join(",");

/** The size an image is drawn at: unchanged when it already fits, otherwise scaled down. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge || longest === 0) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function isAcceptedImageType(type: string): boolean {
  return type in ACCEPTED;
}

/** Reads a File into an AiImage. Throws for an unsupported type or a file the browser cannot decode. */
export async function prepareImage(file: File): Promise<AiImage> {
  const mediaType = ACCEPTED[file.type];
  if (!mediaType) {
    throw new Error("unsupported-image-type");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const size = fitWithin(bitmap.width, bitmap.height, AI_IMAGE_MAX_EDGE);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas-unavailable");
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const dataUrl = canvas.toDataURL(mediaType, 0.9);
    const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
    return { mediaType, data };
  } finally {
    bitmap.close();
  }
}
