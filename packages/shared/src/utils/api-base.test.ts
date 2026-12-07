import { describe, it, expect } from "vite-plus/test";
import { apiBaseUrl } from "./api-base";

describe("apiBaseUrl", () => {
  it("stays same-origin under /api when VITE_API_URL is empty (dev)", () => {
    expect(apiBaseUrl("")).toBe("/api");
    expect(apiBaseUrl("   ")).toBe("/api");
  });

  it("treats an unset VITE_API_URL like an empty one", () => {
    expect(apiBaseUrl(undefined)).toBe("/api");
  });

  it("prefixes /api to an absolute origin", () => {
    expect(apiBaseUrl("https://api.example.com")).toBe("https://api.example.com/api");
  });

  it("drops trailing slashes so URLs never contain //api", () => {
    expect(apiBaseUrl("https://api.example.com/")).toBe("https://api.example.com/api");
    expect(apiBaseUrl("https://api.example.com///")).toBe("https://api.example.com/api");
  });
});
