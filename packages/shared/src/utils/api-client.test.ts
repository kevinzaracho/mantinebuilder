import { describe, it, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { apiClient, initApiClient } from "./api-client";

type FetchMock = ReturnType<typeof vi.fn<typeof fetch>>;

function lastRequestHeaders(fetchMock: FetchMock): Headers {
  const init = fetchMock.mock.calls[0]?.[1];
  return new Headers(init?.headers);
}

describe("apiClient headers", () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    initApiClient({ baseUrl: "/api" });
    fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps every entry of a Headers instance", async () => {
    await apiClient("/health", { headers: new Headers({ "X-Trace": "abc" }) });
    expect(lastRequestHeaders(fetchMock).get("x-trace")).toBe("abc");
  });

  it("keeps entries from a tuple array", async () => {
    await apiClient("/health", { headers: [["X-Trace", "tuple"]] });
    expect(lastRequestHeaders(fetchMock).get("x-trace")).toBe("tuple");
  });

  it("defaults the content type to JSON when there is a body", async () => {
    await apiClient("/auth/sign-in", { method: "POST", body: { email: "a@b.c" } });
    expect(lastRequestHeaders(fetchMock).get("content-type")).toBe("application/json");
  });

  it("lets a caller-provided Content-Type win over the JSON default", async () => {
    await apiClient("/upload", {
      method: "POST",
      body: { ok: true },
      headers: { "Content-Type": "application/merge-patch+json" },
    });
    expect(lastRequestHeaders(fetchMock).get("content-type")).toBe("application/merge-patch+json");
  });
});
