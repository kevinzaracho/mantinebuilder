import { describe, expect, it } from "vite-plus/test";
import { summarizeUserAgent } from "../../src/routes/auth/user-agent";

describe("summarizeUserAgent", () => {
  it("summarises desktop Chrome on macOS", () => {
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      ),
    ).toEqual({ deviceModel: "Unknown device", browser: "Chrome", os: "macOS" });
  });

  it("summarises Safari on an iPhone", () => {
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
      ),
    ).toEqual({ deviceModel: "iPhone", browser: "Safari", os: "iOS" });
  });

  it("reads the model from an Android user agent", () => {
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      ),
    ).toEqual({ deviceModel: "Pixel 8", browser: "Chrome", os: "Android" });
  });

  it("recognises Firefox on Windows and Edge", () => {
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
      ),
    ).toEqual({
      deviceModel: "Unknown device",
      browser: "Firefox",
      os: "Windows",
    });
    expect(
      summarizeUserAgent(
        "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0",
      ),
    ).toMatchObject({ browser: "Edge" });
  });

  it("falls back to the same unknown labels as the old endpoint", () => {
    expect(summarizeUserAgent(null)).toEqual({
      deviceModel: "Unknown device",
      browser: "Unknown browser",
      os: "Unknown OS",
    });
    expect(summarizeUserAgent("curl/8.4.0")).toEqual({
      deviceModel: "Unknown device",
      browser: "Unknown browser",
      os: "Unknown OS",
    });
  });
});
