import { describe, it, expect } from "vite-plus/test";
import { fitWithin, isAcceptedImageType } from "./image-prep";
import { buildUserMessage } from "./user-message";

describe("fitWithin", () => {
  it("keeps an image that already fits", () => {
    expect(fitWithin(800, 600, 1568)).toEqual({ width: 800, height: 600 });
  });

  it("scales the longest side to the limit and keeps the ratio", () => {
    expect(fitWithin(4000, 2000, 1568)).toEqual({ width: 1568, height: 784 });
    expect(fitWithin(1000, 3000, 1500)).toEqual({ width: 500, height: 1500 });
  });

  it("never returns a zero size", () => {
    expect(fitWithin(3000, 1, 1000)).toEqual({ width: 1000, height: 1 });
  });
});

describe("isAcceptedImageType", () => {
  it("accepts the four types the proxy takes", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp", "image/gif"]) {
      expect(isAcceptedImageType(type)).toBe(true);
    }
    expect(isAcceptedImageType("image/svg+xml")).toBe(false);
  });
});

describe("buildUserMessage", () => {
  it("puts images before the text and names the selection", () => {
    const message = buildUserMessage({
      text: "  Make it warmer  ",
      images: [{ mediaType: "image/png", data: "AAAA" }],
      selected: { id: "n1", type: "Button" },
    });
    expect(message.role).toBe("user");
    const content = message.content as { type: string }[];
    expect(content[0]?.type).toBe("image");
    const text = content[1] as { type: "text"; text: string };
    expect(text.type).toBe("text");
    expect(text.text).toContain("Button element with id n1");
    expect(text.text.endsWith("Make it warmer")).toBe(true);
  });

  it("says the page is empty when it is", () => {
    const message = buildUserMessage({ text: "Build a landing page", pageIsEmpty: true });
    const content = message.content as { type: "text"; text: string }[];
    expect(content).toHaveLength(1);
    expect(content[0]?.text.startsWith("The page is empty.")).toBe(true);
  });
});
