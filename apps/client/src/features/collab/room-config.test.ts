import { describe, it, expect } from "vite-plus/test";
import { roomEndpoint } from "./room-config";

const PAGE_URL = "https://app.mantinebuilder.test:5213/project/p1";

describe("roomEndpoint", () => {
  it("uses the page origin and wss when the API base is relative (same origin)", () => {
    expect(roomEndpoint("/api", PAGE_URL, "p1")).toEqual({
      host: "app.mantinebuilder.test:5213",
      protocol: "wss",
      basePath: "api/projects/p1/room",
    });
  });

  it("uses ws for a plain http API (local Worker)", () => {
    expect(roomEndpoint("http://127.0.0.1:8787/api", PAGE_URL, "p1")).toEqual({
      host: "127.0.0.1:8787",
      protocol: "ws",
      basePath: "api/projects/p1/room",
    });
  });

  it("uses wss for an absolute https API origin, keeping a path prefix", () => {
    expect(roomEndpoint("https://api.example.com/base/api", PAGE_URL, "p1")).toEqual({
      host: "api.example.com",
      protocol: "wss",
      basePath: "base/api/projects/p1/room",
    });
  });

  it("encodes the project id", () => {
    expect(roomEndpoint("/api", PAGE_URL, "a/b c").basePath).toBe("api/projects/a%2Fb%20c/room");
  });
});
