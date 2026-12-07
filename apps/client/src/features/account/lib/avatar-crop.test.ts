import { describe, expect, it } from "vite-plus/test";
import { clampAvatarCrop, cropSourceRect, DEFAULT_AVATAR_CROP } from "./avatar-crop";

describe("cropSourceRect", () => {
  it("uses the largest centred square at zoom 1", () => {
    expect(cropSourceRect(400, 300, DEFAULT_AVATAR_CROP)).toEqual({ x: 50, y: 0, size: 300 });
  });

  it("halves the square at zoom 2 and keeps it centred", () => {
    expect(cropSourceRect(400, 400, { zoom: 2, offsetX: 0, offsetY: 0 })).toEqual({
      x: 100,
      y: 100,
      size: 200,
    });
  });

  it("moves the square to the image edges with offsets of -1 and 1", () => {
    expect(cropSourceRect(400, 300, { zoom: 2, offsetX: -1, offsetY: 1 })).toEqual({
      x: 0,
      y: 150,
      size: 150,
    });
  });

  it("clamps zoom and offsets to their ranges", () => {
    expect(cropSourceRect(300, 300, { zoom: 10, offsetX: 5, offsetY: -5 })).toEqual({
      x: 200,
      y: 0,
      size: 100,
    });
  });
});

describe("clampAvatarCrop", () => {
  it("keeps zoom between 1 and the maximum and offsets between -1 and 1", () => {
    expect(clampAvatarCrop({ zoom: 0.5, offsetX: 2, offsetY: -3 })).toEqual({
      zoom: 1,
      offsetX: 1,
      offsetY: -1,
    });
  });
});
