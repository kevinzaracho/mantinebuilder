import { describe, expect, it } from "vite-plus/test";
import { resolveAppUrl, resolveRedirectUrl } from "./app-url";

const APP = "https://app.mantinebuilder.test:5200";

describe("resolveAppUrl", () => {
  const authHost = { protocol: "https:", hostname: "auth.mantinebuilder.test", port: "5500" };

  it("prefers the configured URL and drops trailing slashes", () => {
    expect(resolveAppUrl("https://app.example.com/", authHost)).toBe("https://app.example.com");
  });

  it("derives the sibling app host from the auth host", () => {
    expect(
      resolveAppUrl(undefined, { protocol: "https:", hostname: "auth.example.com", port: "" }),
    ).toBe("https://app.example.com");
    expect(resolveAppUrl("  ", authHost)).toBe("https://app.mantinebuilder.test:5500");
  });

  it("uses the last resort only for hosts that do not follow the naming", () => {
    expect(
      resolveAppUrl(undefined, { protocol: "http:", hostname: "localhost", port: "3000" }),
    ).toBe("https://app.example.com");
  });
});

describe("resolveRedirectUrl", () => {
  it("opens the app root when there is no redirect", () => {
    expect(resolveRedirectUrl(null, APP)).toBe(APP);
    expect(resolveRedirectUrl("", APP)).toBe(APP);
  });

  it("appends app paths to the app origin", () => {
    expect(resolveRedirectUrl("/project/123?tab=pages", APP)).toBe(`${APP}/project/123?tab=pages`);
  });

  it("accepts an absolute URL on the app's own origin", () => {
    expect(resolveRedirectUrl(`${APP}/project/1`, APP)).toBe(`${APP}/project/1`);
  });

  it("ignores every other destination so sign-in cannot be used as an open redirect", () => {
    for (const hostile of [
      "https://evil.example.com/steal",
      "//evil.example.com",
      "/\\evil.example.com",
      "javascript:alert(1)",
      "https://app.mantinebuilder.test:5201/",
      "not a url",
    ]) {
      expect(resolveRedirectUrl(hostile, APP)).toBe(APP);
    }
  });
});
