/**
 * The browser's Anthropic client. It talks to the Mantine Builder proxy (`<api>/api/ai`), never to
 * Anthropic: the key lives in the Worker. The proxy needs the project id on every request
 * (editor role) and the session cookie, so the fetch wrapper always sends credentials.
 */

import Anthropic from "@anthropic-ai/sdk";
import type { runAgent } from "@mantinebuilder/ai";
import { openPlanLimitDialog } from "@features/plans";

/**
 * The client type the agent loop accepts. The app and `@mantinebuilder/ai` resolve different copies of
 * `@anthropic-ai/sdk` (each pins its own zod peer), so the class types differ only by identity.
 * The runtime object is the same kind of client.
 */
export type AiRunnerClient = Parameters<typeof runAgent>[0]["client"];

/** Names the feature for usage records. Must match the proxy's pattern (lowercase, dots, dashes). */
export type AiFeature = "editor.page" | "editor.theme" | "start.project";

export interface AiClientOptions {
  /** The API base plus `/api/ai`, for example `https://api.mantinebuilder.test/api/ai`. */
  baseUrl: string;
  projectId: string;
  feature: AiFeature;
  /** Injected in tests. Defaults to the global fetch. */
  fetchImpl?:
    | ((input: string | URL | Request, init?: RequestInit) => Promise<Response>)
    | undefined;
}

/** A refusal from the proxy (quota, rate limit, not configured...), read from its JSON body. */
export interface AiProxyFailure {
  status: number;
  code: string | null;
  message: string | null;
  resetAt: string | null;
}

export interface AiClientHandle {
  client: AiRunnerClient;
  /** The failure of the most recent request, when it was refused. Null after a success. */
  lastFailure(): AiProxyFailure | null;
}

export function createAiClient(options: AiClientOptions): AiClientHandle {
  const baseFetch = options.fetchImpl ?? ((input, init) => fetch(input, init));
  let failure: AiProxyFailure | null = null;

  const transport = async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    failure = null;
    const response = await baseFetch(input, { ...init, credentials: "include" });
    if (!response.ok) {
      failure = await readProxyFailure(response);
      // An exhausted daily quota opens the plan dialog, whichever flow sent the request
      if (failure.code === "AI_QUOTA_EXCEEDED") {
        openPlanLimitDialog({ code: failure.code, resetAt: failure.resetAt });
      }
    }
    return response;
  };

  const client = new Anthropic({
    baseURL: options.baseUrl,
    // The proxy holds the real key. The SDK needs a value to send, and this one is ignored.
    apiKey: "proxy",
    dangerouslyAllowBrowser: true,
    // A quota or a policy refusal comes back identical on retry, and the proxy marks those
    // `x-should-retry: false`. Two retries are enough for a flaky network.
    maxRetries: 2,
    defaultHeaders: {
      "x-mantinebuilder-project-id": options.projectId,
      "x-mantinebuilder-ai-feature": options.feature,
    },
    fetch: transport,
  });

  return { client: client as unknown as AiRunnerClient, lastFailure: () => failure };
}

/** Reads the proxy's `{ error, code, message, resetAt }` body. Never throws. */
export async function readProxyFailure(response: Response): Promise<AiProxyFailure> {
  const fallback: AiProxyFailure = {
    status: response.status,
    code: null,
    message: null,
    resetAt: null,
  };
  try {
    const body: unknown = await response.clone().json();
    if (typeof body !== "object" || body === null) return fallback;
    const record = body as Record<string, unknown>;
    return {
      status: response.status,
      code: typeof record["code"] === "string" ? record["code"] : null,
      message: typeof record["message"] === "string" ? record["message"] : null,
      resetAt: typeof record["resetAt"] === "string" ? record["resetAt"] : null,
    };
  } catch {
    return fallback;
  }
}
