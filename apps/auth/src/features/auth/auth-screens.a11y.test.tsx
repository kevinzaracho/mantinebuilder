import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { prelogin } from "@lib/api/auth-api";
import { apiGet } from "@lib/api/api-client";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { cleanup, renderScreen } from "../../test/render";
import { AuthLogin } from "./AuthLogin";
import { AuthNew } from "./AuthNew";

vi.mock("@lib/api/auth-api");
vi.mock("@lib/navigation", () => ({
  redirectTo: vi.fn<(url: string) => void>(),
  reloadPage: vi.fn<() => void>(),
}));
vi.mock("@lib/api/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@lib/api/api-client")>()),
  apiGet: vi.fn<typeof import("@lib/api/api-client").apiGet>(),
}));

beforeEach(() => {
  vi.mocked(apiGet).mockResolvedValue({});
  vi.mocked(prelogin).mockResolvedValue({
    algorithm: "pbkdf2-sha256",
    iterations: 1_000,
    salt: "AAAAAAAAAAAAAAAAAAAAAA",
  });
});

afterEach(async () => {
  await cleanup();
  vi.resetAllMocks();
});

describe("auth screens accessibility", () => {
  it("sign-in has no axe violations and no unnamed buttons", async () => {
    const { container } = await renderScreen(<AuthLogin />, { path: "/auth/login" });

    expect(container.querySelector('input[name="identifier"]')).not.toBeNull();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });

  it("sign-up has no axe violations and no unnamed buttons", async () => {
    const { container } = await renderScreen(<AuthNew />, { path: "/auth/new" });

    expect(container.querySelector("form")).not.toBeNull();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });

  it("sign-up in Spanish has no axe violations either", async () => {
    await renderScreen(<AuthNew />, { path: "/auth/new", language: "es" });

    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
