import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AVATAR_MAX_BYTES } from "./avatar-crop";
import { renderAvatarBlob } from "./avatar-image";

/** jsdom has no canvas: the context and encoder are replaced with fakes for these tests. */
describe("renderAvatarBlob (jsdom canvas mock)", () => {
  let drawImage: ReturnType<typeof vi.fn>;
  let encodedTypes: Array<string | undefined>;
  let webpSupported: boolean;
  let encodedSize: number;

  beforeEach(() => {
    drawImage = vi.fn();
    encodedTypes = [];
    webpSupported = true;
    encodedSize = 1024;

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
      imageSmoothingEnabled: false,
      imageSmoothingQuality: "low",
    } as unknown as CanvasRenderingContext2D);

    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback: BlobCallback, type?: string) => {
        encodedTypes.push(type);
        // Browsers without WebP encoding return PNG for an image/webp request.
        const outputType = type === "image/webp" && !webpSupported ? "image/png" : type;
        callback(new Blob([new Uint8Array(encodedSize)], { type: outputType }));
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("draws the crop square into a 256 x 256 canvas and encodes it as WebP", async () => {
    const source = {} as CanvasImageSource;

    const blob = await renderAvatarBlob(source, { x: 10, y: 20, size: 100 });

    expect(drawImage).toHaveBeenCalledWith(source, 10, 20, 100, 100, 0, 0, 256, 256);
    expect(encodedTypes).toEqual(["image/webp"]);
    expect(blob.type).toBe("image/webp");
  });

  it("falls back to PNG when the browser cannot encode WebP", async () => {
    webpSupported = false;

    const blob = await renderAvatarBlob({} as CanvasImageSource, { x: 0, y: 0, size: 50 });

    expect(encodedTypes).toEqual(["image/webp", "image/png"]);
    expect(blob.type).toBe("image/png");
  });

  it("refuses to upload an avatar over the 1 MB limit", async () => {
    encodedSize = AVATAR_MAX_BYTES + 1;

    await expect(
      renderAvatarBlob({} as CanvasImageSource, { x: 0, y: 0, size: 50 }),
    ).rejects.toThrow("larger than 1 MB");
  });

  it("fails clearly when the canvas has no 2D context", async () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);

    await expect(
      renderAvatarBlob({} as CanvasImageSource, { x: 0, y: 0, size: 50 }),
    ).rejects.toThrow("cannot resize images");
  });
});
