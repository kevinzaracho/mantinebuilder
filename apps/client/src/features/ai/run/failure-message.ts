/**
 * Turns a failed run into a short message the user can act on. The proxy's error codes come from
 * the Worker (see docs/v5/06-ai.md); the agent's own error codes cover the rest.
 */

import type { AgentError } from "@mantinebuilder/ai";
import type { AiProxyFailure } from "../ai-sdk";

export interface FailureText {
  key: string;
  values: Record<string, string | number>;
}

export interface RunOutcomeForFailure {
  error: AgentError | null;
  stopReason: string | null;
  refusalCategory: string | null;
}

export function describeFailure(input: {
  outcome: RunOutcomeForFailure | null;
  proxy: AiProxyFailure | null;
  offline: boolean;
  resetAtText?: string | undefined;
}): FailureText | null {
  const { outcome, proxy, offline } = input;
  if (proxy) {
    switch (proxy.code) {
      case "AI_QUOTA_EXCEEDED":
        return { key: "error.quota", values: { time: input.resetAtText ?? "" } };
      case "AI_RATE_LIMITED":
      case "AI_UPSTREAM_RATE_LIMITED":
        return { key: "error.rateLimited", values: {} };
      case "AI_NOT_CONFIGURED":
        return { key: "error.notConfigured", values: {} };
      case "AI_REQUEST_REJECTED":
      case "AI_PROJECT_REQUIRED":
      case "AI_BAD_FEATURE":
        return { key: "error.rejected", values: {} };
      case "AI_UNAVAILABLE":
        return { key: "error.unavailable", values: {} };
      default:
        break;
    }
    if (proxy.status === 401) return { key: "error.signIn", values: {} };
    if (proxy.status === 403 || proxy.status === 404) return { key: "error.noAccess", values: {} };
  }
  if (offline) return { key: "error.offline", values: {} };
  if (!outcome) return null;
  if (outcome.stopReason === "refusal") {
    return { key: "error.refusal", values: {} };
  }
  if (outcome.error) {
    switch (outcome.error.code) {
      case "rate_limited":
        return { key: "error.rateLimited", values: {} };
      case "overloaded":
        return { key: "error.unavailable", values: {} };
      case "tool_input_truncated":
        return { key: "error.truncated", values: {} };
      case "max_turns":
        return { key: "error.maxTurns", values: {} };
      default:
        return { key: "error.generic", values: {} };
    }
  }
  return null;
}
