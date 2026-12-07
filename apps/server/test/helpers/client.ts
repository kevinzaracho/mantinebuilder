import type { Harness } from "./harness";

export type JsonValue = unknown;

/**
 * Cookie-aware HTTP client over `app.request`. Each client has its own cf-connecting-ip so
 * rate-limit counters do not leak between tests unless a test wants them to.
 */
export class TestClient {
  readonly cookies = new Map<string, string>();

  constructor(
    private readonly harness: Harness,
    readonly ip: string = randomIp(),
  ) {}

  cookie(name: string): string | undefined {
    return this.cookies.get(name);
  }

  clearCookies(): void {
    this.cookies.clear();
  }

  /**
   * Sends a request. `body` is JSON-encoded, except a FormData instance, which is sent as
   * multipart and gets its boundary from fetch.
   */
  async send(
    method: string,
    path: string,
    options: { body?: unknown; headers?: Record<string, string> } = {},
  ): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set("cf-connecting-ip", this.ip);
    if (this.cookies.size > 0) {
      headers.set(
        "cookie",
        [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }
    const init: RequestInit = { method, headers };
    if (options.body instanceof FormData) {
      init.body = options.body;
    } else if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      init.body = JSON.stringify(options.body);
    }
    const response = await this.harness.request(path, init);
    this.absorbCookies(response);
    return response;
  }

  get(path: string, headers?: Record<string, string>): Promise<Response> {
    return this.send("GET", path, headers ? { headers } : {});
  }

  post(path: string, body?: unknown): Promise<Response> {
    return this.send("POST", path, body === undefined ? {} : { body });
  }

  patch(path: string, body?: unknown): Promise<Response> {
    return this.send("PATCH", path, body === undefined ? {} : { body });
  }

  put(path: string, body?: unknown): Promise<Response> {
    return this.send("PUT", path, body === undefined ? {} : { body });
  }

  delete(path: string, body?: unknown): Promise<Response> {
    return this.send("DELETE", path, body === undefined ? {} : { body });
  }

  /** Reads the response body as JSON. */
  async json<T = JsonValue>(response: Response): Promise<T> {
    return (await response.json()) as T;
  }

  private absorbCookies(response: Response): void {
    for (const raw of response.headers.getSetCookie()) {
      const [pair = "", ...attributes] = raw.split(";");
      const separator = pair.indexOf("=");
      if (separator <= 0) {
        continue;
      }
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1);
      const expired = attributes.some((attribute) => {
        const trimmed = attribute.trim().toLowerCase();
        return trimmed === "max-age=0" || trimmed.startsWith("expires=thu, 01 jan 1970");
      });
      if (expired || value === "") {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }
}

function randomIp(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `10.${bytes[1]}.${bytes[2]}.${bytes[3]}`;
}
