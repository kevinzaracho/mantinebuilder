import { describe, expect, it } from "vite-plus/test";
import { collaboratorSeatDecision } from "./usage";

describe("collaboratorSeatDecision", () => {
  it("never refuses when the plan has no collaborator limit", () => {
    expect(collaboratorSeatDecision({ limit: null, used: 500, adding: 500 })).toEqual({
      allowed: true,
    });
  });

  it("allows seats up to exactly the limit", () => {
    expect(collaboratorSeatDecision({ limit: 3, used: 2, adding: 1 })).toEqual({ allowed: true });
    expect(collaboratorSeatDecision({ limit: 3, used: 0, adding: 3 })).toEqual({ allowed: true });
  });

  it("refuses the seat past the limit, and reports the seats in use", () => {
    expect(collaboratorSeatDecision({ limit: 3, used: 3, adding: 1 })).toEqual({
      allowed: false,
      limit: 3,
      used: 3,
    });
  });

  it("refuses a batch that would cross the limit, even if part of it fits", () => {
    expect(collaboratorSeatDecision({ limit: 3, used: 2, adding: 2 })).toEqual({
      allowed: false,
      limit: 3,
      used: 2,
    });
  });

  it("allows an empty request even at the limit", () => {
    expect(collaboratorSeatDecision({ limit: 3, used: 3, adding: 0 })).toEqual({ allowed: true });
  });
});
