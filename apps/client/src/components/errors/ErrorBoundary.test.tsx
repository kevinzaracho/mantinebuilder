import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { AppErrorFallback, errorReport } from "./AppErrorFallback";
import { ErrorBoundary } from "./ErrorBoundary";

const flags = { shouldThrow: true };

function Boom() {
  if (flags.shouldThrow) {
    throw new Error("component exploded");
  }
  return <p>canvas content</p>;
}

describe("ErrorBoundary", () => {
  it("shows the fallback instead of a blank screen when a child throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    flags.shouldThrow = true;

    render(
      <ErrorBoundary name="test" fallback={({ error }) => <p>recovered from {error.message}</p>}>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByText("recovered from component exploded")).toBeInTheDocument();
    vi.mocked(console.error).mockRestore();
  });

  it("renders the children again after reset", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    flags.shouldThrow = true;

    render(
      <ErrorBoundary name="test" fallback={({ reset }) => <button onClick={reset}>retry</button>}>
        <Boom />
      </ErrorBoundary>,
    );

    flags.shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "retry" }));

    expect(screen.getByText("canvas content")).toBeInTheDocument();
    vi.mocked(console.error).mockRestore();
  });
});

describe("AppErrorFallback", () => {
  it("offers reload, start and copy-details actions in English", () => {
    render(<AppErrorFallback error={new Error("boom")} />);

    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to start" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy error details" })).toBeInTheDocument();
  });

  it("hides the start action inside the canvas iframe", () => {
    render(<AppErrorFallback error={new Error("boom")} showHome={false} />);

    expect(screen.queryByRole("button", { name: "Go to start" })).not.toBeInTheDocument();
  });

  it("builds a report without the query string", () => {
    const report = errorReport(new Error("boom"));

    expect(report).toContain("Error: boom");
    expect(report).not.toContain("?");
  });
});
