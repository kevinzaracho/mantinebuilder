import Anthropic from "@anthropic-ai/sdk";
import { getDb } from "../../db/client";
import type { AppContext, Env } from "../../env";
import { checkProjectAccess } from "../../lib/access";
import { logger } from "../../lib/logger";
import { getAuth } from "../../lib/sessions";
import { ProjectRole } from "@shared/roles";
import { aiEnv, readAiConfig } from "./config";
import {
  AI_MAX_BODY_BYTES,
  applyRequestPolicy,
  parseBetaHeader,
  type UpstreamBody,
} from "./policy";
import { quotaStatus, recordRequest, recordUsage, releaseRequest } from "./quota";
import { meterStream } from "./usage-meter";

const PROJECT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const FEATURE_PATTERN = /^[a-z][a-z0-9._-]{0,47}$/;
const DEFAULT_FEATURE = "unspecified";
const BURST_WINDOW_SECONDS = 60;
/**
 * Refusals the browser SDK must not retry on its own (it retries 429 and 5xx by default). The
 * quota, the burst limit and the request policy will refuse the same way on every try.
 */
const NO_RETRY = { "x-should-retry": "false" } as const;

/**
 * POST /api/ai/v1/messages: the Claude proxy. The browser's SDK points here (baseURL = <api>/api/ai)
 * and this forwards one Messages request. The key never leaves the Worker. The response is the
 * upstream server-sent event stream, passed through without parsing.
 *
 * Headers: `x-mantinebuilder-project-id` (required, the caller needs editor role), `x-mantinebuilder-ai-feature`
 * (optional, names the feature for usage records), `anthropic-beta` (allowlisted values only).
 */
export async function handleMessages(c: AppContext): Promise<Response> {
  const env = aiEnv(c);
  const auth = await getAuth(c);
  if (!auth.authenticated) {
    return c.json({ error: true, message: "Not authenticated" }, 401);
  }
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return c.json(
      {
        error: true,
        code: "AI_NOT_CONFIGURED",
        message: "AI features are not configured on this server.",
      },
      503,
      NO_RETRY,
    );
  }

  const burst = await checkBurstLimit(env, auth.userId);
  if (!burst) {
    return c.json(
      {
        error: true,
        code: "AI_RATE_LIMITED",
        message: "Too many AI requests. Wait a minute and try again.",
        retryAfterSeconds: BURST_WINDOW_SECONDS,
      },
      429,
      { "Retry-After": String(BURST_WINDOW_SECONDS), ...NO_RETRY },
    );
  }

  const projectId = parseProjectId(c.req.header("x-mantinebuilder-project-id"));
  if (!projectId) {
    return c.json(
      {
        error: true,
        code: "AI_PROJECT_REQUIRED",
        message: "Send x-mantinebuilder-project-id with the project this request is for.",
      },
      400,
      NO_RETRY,
    );
  }
  const access = await checkProjectAccess(getDb(env), auth.userId, projectId, ProjectRole.EDITOR);
  if (!access.allowed) {
    return c.json({ error: true, message: access.message }, access.status, NO_RETRY);
  }

  const featureHeader = c.req.header("x-mantinebuilder-ai-feature");
  if (featureHeader !== undefined && !FEATURE_PATTERN.test(featureHeader)) {
    return c.json(
      {
        error: true,
        code: "AI_BAD_FEATURE",
        message: "x-mantinebuilder-ai-feature has an invalid name.",
      },
      400,
      NO_RETRY,
    );
  }
  const feature = featureHeader ?? DEFAULT_FEATURE;

  const text = await readCappedText(c.req.raw, AI_MAX_BODY_BYTES);
  if (text === null) {
    return c.json(
      { error: true, code: "AI_BODY_TOO_LARGE", message: "The request is larger than 8 MB." },
      413,
      NO_RETRY,
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    return c.json({ error: true, message: "Invalid JSON body" }, 400, NO_RETRY);
  }

  const config = readAiConfig(env);
  const policy = applyRequestPolicy(raw, {
    model: config.model,
    userId: auth.userId,
    requestedBetas: parseBetaHeader(c.req.header("anthropic-beta") ?? null),
  });
  if (!policy.ok) {
    return c.json(
      { error: true, code: "AI_REQUEST_REJECTED", message: policy.message },
      400,
      NO_RETRY,
    );
  }

  const db = getDb(env);
  const now = Date.now();
  const status = await quotaStatus(db, auth.userId, config, now);
  if (!status) {
    return c.json({ error: true, message: "User not found" }, 401);
  }
  if (status.used >= status.limit) {
    return c.json(
      {
        error: true,
        code: "AI_QUOTA_EXCEEDED",
        message: `You have used today's ${status.limit} AI requests.`,
        resetAt: status.resetAt.toISOString(),
        used: status.used,
        limit: status.limit,
      },
      429,
      NO_RETRY,
    );
  }

  const usageId = await recordRequest(db, { userId: auth.userId, projectId, feature, now });
  const client = new Anthropic({ apiKey, maxRetries: 2 });
  try {
    // The body was built from the allowlisted fields by applyRequestPolicy, so it has the API's shape.
    const upstream = await client.beta.messages
      .create(withBetas(policy.body, policy.betas) as never, { signal: c.req.raw.signal })
      .asResponse();
    // The bytes pass through unchanged. The usage the stream reports is stored once it ends.
    const body = upstream.body
      ? meterStream(upstream.body, (totals) =>
          inBackground(
            c,
            recordUsage(db, usageId, totals).catch((usageError: unknown) => {
              logger.error("[ai] Could not record token usage:", usageError);
            }),
          ),
        )
      : null;
    return new Response(body, { status: 200, headers: streamHeaders(upstream) });
  } catch (error) {
    await releaseRequest(c.env, usageId).catch((releaseError: unknown) => {
      logger.error("[ai] Could not release a quota row:", releaseError);
    });
    return upstreamErrorResponse(c, error);
  }
}

function withBetas(body: UpstreamBody, betas: string[]): Record<string, unknown> {
  return { ...body, betas };
}

/**
 * Runs a task after the response with `waitUntil` when the runtime has an execution context
 * (Workers), and as a plain promise otherwise (tests). The task must not reject.
 */
function inBackground(c: AppContext, task: Promise<void>): void {
  try {
    c.executionCtx.waitUntil(task);
  } catch {
    // No execution context: the task still runs as a plain promise.
  }
}

function streamHeaders(upstream: Response): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  };
  const requestId = upstream.headers.get("request-id");
  if (requestId) headers["Request-Id"] = requestId;
  return headers;
}

/** Maps an SDK error to a response the browser can show. Never includes the key or the headers. */
function upstreamErrorResponse(c: AppContext, error: unknown): Response {
  if (error instanceof Anthropic.APIUserAbortError) {
    // 499 is the de facto "client closed the request" status. Hono's typed helpers do not allow it.
    return new Response(
      JSON.stringify({ error: true, code: "AI_CANCELLED", message: "The request was cancelled." }),
      {
        status: 499,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
  if (error instanceof Anthropic.APIError) {
    // A transient upstream 429 stays retryable: the browser SDK backs off and tries again.
    if (error.status === 429) {
      return c.json(
        {
          error: true,
          code: "AI_UPSTREAM_RATE_LIMITED",
          message: "The AI service is busy. Try again shortly.",
        },
        429,
      );
    }
    if (error.status === 400 || error.status === 413 || error.status === 422) {
      const message = error.message.slice(0, 300);
      return c.json({ error: true, code: "AI_REQUEST_REJECTED", message }, 400, NO_RETRY);
    }
    logger.error(`[ai] Upstream error with status ${error.status}`);
  } else {
    logger.error(
      "[ai] Upstream request failed:",
      error instanceof Error ? error.name : "unknown error",
    );
  }
  return c.json(
    {
      error: true,
      code: "AI_UNAVAILABLE",
      message: "The AI service is unavailable right now. Try again in a moment.",
    },
    503,
  );
}

/** Per-user burst limit with the Rate Limiting binding. Fails open when the binding is missing or errors. */
async function checkBurstLimit(env: Env, userId: string): Promise<boolean> {
  if (!env.AI_RATE_LIMITER) return true;
  try {
    const outcome = await env.AI_RATE_LIMITER.limit({ key: `ai:${userId}` });
    return outcome.success;
  } catch (error) {
    logger.error("[ai] Burst limiter error, allowing the request:", error);
    return true;
  }
}

function parseProjectId(value: string | undefined): string | null {
  return value !== undefined && PROJECT_ID_PATTERN.test(value) ? value : null;
}

/**
 * Reads the body as text, refusing anything over `limit` bytes. The Content-Length check comes
 * first; the stream is still counted in case the length was missing or wrong. Null means too large.
 */
export async function readCappedText(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}
