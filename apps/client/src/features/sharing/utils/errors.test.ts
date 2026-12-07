import { describe, it, expect } from "vite-plus/test";
import { ApiClientError } from "@lib/api/api-client";
import { sharingErrorKey } from "./errors";

describe("sharingErrorKey", () => {
  it("maps statuses to translated messages", () => {
    expect(sharingErrorKey(new ApiClientError("x", 429))).toBe("errors.rateLimited");
    expect(sharingErrorKey(new ApiClientError("x", 403))).toBe("errors.forbidden");
    expect(sharingErrorKey(new ApiClientError("x", 404))).toBe("errors.notFound");
    expect(sharingErrorKey(new ApiClientError("x", 409))).toBe("errors.alreadyAccepted");
    expect(sharingErrorKey(new ApiClientError("x", 410))).toBe("errors.invitationUnavailable");
  });

  it("reads a 403 on accept as a wrong account", () => {
    expect(sharingErrorKey(new ApiClientError("x", 403), "accept")).toBe("errors.wrongAccount");
  });

  it("falls back to the generic message for anything else", () => {
    expect(sharingErrorKey(new ApiClientError("x", 500))).toBe("errors.generic");
    expect(sharingErrorKey(new Error("network down"))).toBe("errors.generic");
  });
});
