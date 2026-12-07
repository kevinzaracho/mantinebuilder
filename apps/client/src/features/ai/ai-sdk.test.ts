import { describe, it, expect, vi, beforeEach } from "vite-plus/test";
import { openPlanLimitDialog } from "@features/plans";
import { createAiClient } from "./ai-sdk";

// The quota test checks the call; the plan dialog itself has its own tests in features/plans.
vi.mock("@features/plans", () => ({ openPlanLimitDialog: vi.fn<() => boolean>(() => true) }));

const BASE = "https://api.mantinebuilder.test/api/ai";

beforeEach(() => {
  vi.mocked(openPlanLimitDialog).mockClear();
});

function refusal(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify({ error: true, ...body }), {
    status,
    headers: { "content-type": "application/json", "x-should-retry": "false" },
  });
}

describe("createAiClient", () => {
  it("sends the project and feature headers, the session cookie, and posts to the proxy path", async () => {
    const fetchImpl = vi.fn<() => Promise<Response>>(async () =>
      refusal(
        { code: "AI_QUOTA_EXCEEDED", message: "Quota", resetAt: "2026-10-29T00:00:00.000Z" },
        429,
      ),
    );
    const handle = createAiClient({
      baseUrl: BASE,
      projectId: "proj_1",
      feature: "editor.page",
      fetchImpl,
    });

    await expect(
      handle.client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "hi" }],
      }),
    ).rejects.toBeDefined();

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url).startsWith(`${BASE}/v1/messages`)).toBe(true);
    expect(init.credentials).toBe("include");
    const headers = new Headers(init.headers);
    expect(headers.get("x-mantinebuilder-project-id")).toBe("proj_1");
    expect(headers.get("x-mantinebuilder-ai-feature")).toBe("editor.page");
  });

  it("keeps the proxy's refusal code so the UI can explain it", async () => {
    const fetchImpl = vi.fn<() => Promise<Response>>(async () =>
      refusal({ code: "AI_RATE_LIMITED", message: "Busy" }, 429),
    );
    const handle = createAiClient({
      baseUrl: BASE,
      projectId: "proj_1",
      feature: "editor.theme",
      fetchImpl,
    });

    await handle.client.beta.messages
      .create({
        model: "claude-opus-5-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "hi" }],
      })
      .catch(() => undefined);

    expect(handle.lastFailure()).toEqual({
      status: 429,
      code: "AI_RATE_LIMITED",
      message: "Busy",
      resetAt: null,
    });
  });

  it("clears the failure after a request that succeeds", async () => {
    const fetchImpl = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(refusal({ code: "AI_UNAVAILABLE" }, 503))
      .mockResolvedValueOnce(
        new Response("{}", { status: 200, headers: { "content-type": "application/json" } }),
      );
    const handle = createAiClient({
      baseUrl: BASE,
      projectId: "proj_1",
      feature: "start.project",
      fetchImpl,
    });

    await handle.client.beta.messages
      .create({
        model: "claude-opus-5-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "a" }],
      })
      .catch(() => undefined);
    expect(handle.lastFailure()?.code).toBe("AI_UNAVAILABLE");

    await handle.client.beta.messages
      .create({
        model: "claude-opus-5-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "b" }],
      })
      .catch(() => undefined);
    expect(handle.lastFailure()).toBeNull();
  });

  it("opens the plan dialog with the reset time when the daily quota is used up", async () => {
    const resetAt = "2026-10-30T00:00:00.000Z";
    const fetchImpl = vi.fn<() => Promise<Response>>(async () =>
      refusal({ code: "AI_QUOTA_EXCEEDED", message: "Quota", resetAt }, 429),
    );
    const handle = createAiClient({
      baseUrl: BASE,
      projectId: "proj_1",
      feature: "editor.page",
      fetchImpl,
    });

    await handle.client.beta.messages
      .create({
        model: "claude-opus-5-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "hi" }],
      })
      .catch(() => undefined);

    expect(openPlanLimitDialog).toHaveBeenCalledWith({ code: "AI_QUOTA_EXCEEDED", resetAt });
  });

  it("leaves the plan dialog closed for other refusals", async () => {
    const fetchImpl = vi.fn<() => Promise<Response>>(async () =>
      refusal({ code: "AI_RATE_LIMITED", message: "Busy" }, 429),
    );
    const handle = createAiClient({
      baseUrl: BASE,
      projectId: "proj_1",
      feature: "editor.page",
      fetchImpl,
    });

    await handle.client.beta.messages
      .create({
        model: "claude-opus-5-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "hi" }],
      })
      .catch(() => undefined);

    expect(openPlanLimitDialog).not.toHaveBeenCalled();
  });
});
