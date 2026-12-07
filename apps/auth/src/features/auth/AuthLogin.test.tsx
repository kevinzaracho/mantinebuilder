import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { PASSWORD_RESET_REQUIRED } from "@mantinebuilder/shared/auth";
import { getAppUrl } from "@lib/app-url";
import { prelogin, signIn } from "@lib/api/auth-api";
import { apiGet } from "@lib/api/api-client";
import { redirectTo } from "@lib/navigation";
import { click, flush, queryByText, submit, typeInto, waitFor } from "../../test/dom";
import { cleanup, renderScreen } from "../../test/render";
import { AuthLogin } from "./AuthLogin";

vi.mock("@lib/api/auth-api");
vi.mock("@lib/navigation", () => ({
  redirectTo: vi.fn<(url: string) => void>(),
  reloadPage: vi.fn<() => void>(),
}));
vi.mock("@lib/api/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@lib/api/api-client")>()),
  apiGet: vi.fn<typeof import("@lib/api/api-client").apiGet>(),
}));

const PLAIN_PASSWORD = "correct horse battery 9";
const PRELOGIN = {
  algorithm: "pbkdf2-sha256",
  iterations: 1_000,
  salt: "AAAAAAAAAAAAAAAAAAAAAA",
} as const;

async function fillAndSubmit(container: HTMLElement, identifier: string) {
  await typeInto(
    container.querySelector<HTMLInputElement>('input[name="identifier"]')!,
    identifier,
  );
  await typeInto(
    container.querySelector<HTMLInputElement>('input[name="password"]')!,
    PLAIN_PASSWORD,
  );
  await submit(container.querySelector("form")!);
}

beforeEach(() => {
  vi.mocked(apiGet).mockResolvedValue({});
  vi.mocked(prelogin).mockResolvedValue(PRELOGIN);
});

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("AuthLogin", () => {
  it("asks for the salt, derives the key and sends only the key", async () => {
    vi.mocked(signIn).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AuthLogin />, { path: "/auth/login" });

    await fillAndSubmit(container, "kevin@example.com");

    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
    expect(prelogin).toHaveBeenCalledWith("kevin@example.com");

    const payload = vi.mocked(signIn).mock.calls[0]![0];
    expect(Object.keys(payload).sort()).toEqual(["identifier", "passwordKey"]);
    expect(payload.identifier).toBe("kevin@example.com");
    expect(payload.passwordKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // The plain password is in no request the form made.
    expect(
      JSON.stringify([vi.mocked(prelogin).mock.calls, vi.mocked(signIn).mock.calls]),
    ).not.toContain(PLAIN_PASSWORD);

    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith(getAppUrl()));
  });

  it("shows the securing state while the key is derived", async () => {
    let releasePrelogin: (value: typeof PRELOGIN) => void = () => undefined;
    vi.mocked(prelogin).mockReturnValue(
      new Promise((resolve) => {
        releasePrelogin = resolve;
      }),
    );
    vi.mocked(signIn).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AuthLogin />, { path: "/auth/login" });

    await fillAndSubmit(container, "kevin");

    expect(queryByText(container, "Securing your password…")).not.toBeNull();
    expect(signIn).not.toHaveBeenCalled();

    releasePrelogin(PRELOGIN);
    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
    await flush();
    expect(queryByText(container, "Securing your password…")).toBeNull();
  });

  it("sends easySignIn when 'Remember me' is on", async () => {
    vi.mocked(signIn).mockResolvedValue({ success: true });
    const { container } = await renderScreen(<AuthLogin />, { path: "/auth/login" });

    await click(container.querySelector('input[type="checkbox"]')!);
    await fillAndSubmit(container, "kevin");

    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
    expect(vi.mocked(signIn).mock.calls[0]![0].easySignIn).toBe(true);
  });

  it("explains a legacy account and links to the reset-by-code flow", async () => {
    vi.mocked(signIn).mockResolvedValue({
      error: true,
      code: PASSWORD_RESET_REQUIRED,
      message: "This account must be reset with a verification code sent to your email.",
    });
    const { container } = await renderScreen(<AuthLogin />, { path: "/auth/login" });

    await fillAndSubmit(container, "old.user@example.com");

    await waitFor(() =>
      expect(container.querySelector('[data-testid="legacy-password-alert"]')).not.toBeNull(),
    );
    const alert = container.querySelector('[data-testid="legacy-password-alert"]')!;
    expect(alert.textContent).toContain("Password reset required");
    expect(alert.textContent).toContain("We upgraded how passwords are protected");

    const link = alert.querySelector("a")!;
    expect(link.getAttribute("href")).toBe(
      "/auth/forgot-password?identifier=old.user%40example.com",
    );

    // No generic "Login error" toast and no redirect.
    expect(document.body.textContent).not.toContain("Login error");
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it("keeps sending unverified accounts to the code screen", async () => {
    vi.mocked(signIn).mockResolvedValue({
      error: true,
      code: "EMAIL_NOT_VERIFIED",
      email: "kevin@example.com",
      message: "Please verify your email before signing in",
    });
    const { container } = await renderScreen(<AuthLogin />, { path: "/auth/login" });

    await fillAndSubmit(container, "kevin");

    await waitFor(() =>
      expect(container.ownerDocument.querySelector('[data-testid="location"]')?.textContent).toBe(
        "/auth/new/confirm?email=kevin%40example.com",
      ),
    );
  });
});
