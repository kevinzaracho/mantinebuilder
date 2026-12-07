import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { logger } from "@mantinebuilder/shared/utils";
import { reloadPage } from "@lib/navigation";
import { click, flush } from "../../test/dom";
import { cleanup, renderBare } from "../../test/render";
import { AppErrorBoundary } from "./AppErrorBoundary";

vi.mock("@lib/navigation", () => ({
  redirectTo: vi.fn<(url: string) => void>(),
  reloadPage: vi.fn<() => void>(),
}));
vi.mock("@mantinebuilder/shared/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mantinebuilder/shared/utils")>()),
  logger: {
    error: vi.fn<(message: string | Error, context?: Record<string, unknown>) => void>(),
    warn: vi.fn<(message: string, context?: Record<string, unknown>) => void>(),
    info: vi.fn<(message: string, context?: Record<string, unknown>) => void>(),
  },
}));

function Boom(): never {
  throw new Error("kaboom");
}

beforeEach(() => {
  // React prints every caught render error; the tests expect them.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  await cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("AppErrorBoundary", () => {
  it("renders its children while nothing throws", async () => {
    const { container } = await renderBare(
      <AppErrorBoundary>
        <p>all good</p>
      </AppErrorBoundary>,
    );

    expect(container.textContent).toBe("all good");
  });

  it("shows the recovery screen when a child throws, and logs the error", async () => {
    const { container } = await renderBare(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );

    const screen = container.querySelector('[role="alert"]')!;
    expect(screen.textContent).toContain("Something went wrong");
    expect(screen.textContent).toContain("Reload page");
    expect(screen.textContent).toContain("Go to start");
    expect(screen.textContent).toContain("Copy error details");
    expect(screen.querySelector("a")?.getAttribute("href")).toBe("/");
    expect(screen.querySelector("pre")?.textContent).toContain("Error: kaboom");

    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(logger.error).mock.calls[0]![0]).toMatchObject({ message: "kaboom" });
  });

  it("speaks Spanish when the saved language is Spanish", async () => {
    window.localStorage.setItem("i18nextLng", "es");

    const { container } = await renderBare(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );

    expect(container.textContent).toContain("Algo salió mal");
    expect(container.textContent).toContain("Recargar la página");
  });

  it("reloads the page from the main button", async () => {
    const { container } = await renderBare(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );

    const reload = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Reload page",
    )!;
    await click(reload);

    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it("copies a report that leaves out the query string", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    window.history.replaceState(null, "", "/auth/login?email=private%40example.com");

    const { container } = await renderBare(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );
    const copy = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Copy error details",
    )!;
    await click(copy);
    await flush();

    expect(writeText).toHaveBeenCalledTimes(1);
    const report = writeText.mock.calls[0]![0];
    expect(report).toContain("Error: kaboom");
    expect(report).toContain("/auth/login");
    expect(report).not.toContain("private");
    expect(container.textContent).toContain("Details copied");
  });
});
