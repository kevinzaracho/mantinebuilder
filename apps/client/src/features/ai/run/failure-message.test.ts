import { describe, it, expect } from "vite-plus/test";
import { describeFailure } from "./failure-message";

const noOutcome = { error: null, stopReason: "end_turn", refusalCategory: null };

function proxy(code: string | null, status = 429) {
  return { status, code, message: null, resetAt: null };
}

describe("describeFailure", () => {
  it("returns null when the run succeeded", () => {
    expect(describeFailure({ outcome: noOutcome, proxy: null, offline: false })).toBeNull();
  });

  it("maps every proxy refusal code to a message", () => {
    expect(
      describeFailure({
        outcome: null,
        proxy: proxy("AI_QUOTA_EXCEEDED"),
        offline: false,
        resetAtText: "10:00",
      }),
    ).toEqual({ key: "error.quota", values: { time: "10:00" } });
    expect(
      describeFailure({ outcome: null, proxy: proxy("AI_RATE_LIMITED"), offline: false })?.key,
    ).toBe("error.rateLimited");
    expect(
      describeFailure({ outcome: null, proxy: proxy("AI_NOT_CONFIGURED", 503), offline: false })
        ?.key,
    ).toBe("error.notConfigured");
    expect(
      describeFailure({ outcome: null, proxy: proxy("AI_REQUEST_REJECTED", 400), offline: false })
        ?.key,
    ).toBe("error.rejected");
    expect(
      describeFailure({ outcome: null, proxy: proxy("AI_UNAVAILABLE", 503), offline: false })?.key,
    ).toBe("error.unavailable");
  });

  it("maps authentication and access statuses", () => {
    expect(describeFailure({ outcome: null, proxy: proxy(null, 401), offline: false })?.key).toBe(
      "error.signIn",
    );
    expect(describeFailure({ outcome: null, proxy: proxy(null, 403), offline: false })?.key).toBe(
      "error.noAccess",
    );
  });

  it("reports offline before anything else the run says", () => {
    expect(describeFailure({ outcome: noOutcome, proxy: null, offline: true })?.key).toBe(
      "error.offline",
    );
  });

  it("explains refusals and the agent's own errors", () => {
    expect(
      describeFailure({
        outcome: { error: null, stopReason: "refusal", refusalCategory: "cyber" },
        proxy: null,
        offline: false,
      })?.key,
    ).toBe("error.refusal");
    const agentError = (code: "tool_input_truncated" | "max_turns" | "overloaded" | "unknown") => ({
      error: { code, message: "x" },
      stopReason: "error",
      refusalCategory: null,
    });
    expect(
      describeFailure({ outcome: agentError("tool_input_truncated"), proxy: null, offline: false })
        ?.key,
    ).toBe("error.truncated");
    expect(
      describeFailure({ outcome: agentError("max_turns"), proxy: null, offline: false })?.key,
    ).toBe("error.maxTurns");
    expect(
      describeFailure({ outcome: agentError("overloaded"), proxy: null, offline: false })?.key,
    ).toBe("error.unavailable");
    expect(
      describeFailure({ outcome: agentError("unknown"), proxy: null, offline: false })?.key,
    ).toBe("error.generic");
  });
});
