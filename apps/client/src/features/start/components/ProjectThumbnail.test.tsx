import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@features/sharing/test/test-utils";
import { loadEnglishStrings } from "../test/start-test-i18n";
import { CANVAS_ANSWER_TIMEOUT_MS, ProjectThumbnail } from "./ProjectThumbnail";

// The card is on screen and has a width; the page to show is ready.
vi.mock("@mantine/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mantine/hooks")>()),
  useIntersection: () => ({ ref: () => undefined, entry: { isIntersecting: true } }),
}));

vi.mock("./useThumbnailSource", () => ({
  useLocalThumbnailSource: () => ({
    status: "ready",
    source: {
      nodes: [{ id: "hero", type: "Box", props: {} }],
      themeJson: null,
      canvasBackground: "white",
    },
  }),
  useRemoteThumbnailSource: () => ({ status: "loading" }),
}));

vi.mock("@renderer/fonts/use-page-fonts", () => ({
  usePageFonts: () => ({ fontFamilyMap: {} }),
}));

class SizedResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    this.callback([], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

describe("ProjectThumbnail", () => {
  beforeAll(() => loadEnglishStrings());

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("ResizeObserver", SizedResizeObserver);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(320);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // A canvas that loaded but never answers used to leave a grey frame forever, as if it were still
  // loading.
  it("says the preview is not available when the loaded canvas never answers", async () => {
    renderWithProviders(<ProjectThumbnail projectId="p1" projectName="Cafe" isLocal />);

    fireEvent.load(screen.getByTitle("Cafe"));
    await act(() => vi.advanceTimersByTimeAsync(CANVAS_ANSWER_TIMEOUT_MS - 1_000));
    expect(screen.queryByText("Preview not available")).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(2_000));

    expect(screen.getByText("Preview not available")).toBeInTheDocument();
    expect(screen.queryByTitle("Cafe")).not.toBeInTheDocument();
  });

  it("keeps waiting while the canvas is still loading", async () => {
    renderWithProviders(<ProjectThumbnail projectId="p1" projectName="Cafe" isLocal />);

    await act(() => vi.advanceTimersByTimeAsync(CANVAS_ANSWER_TIMEOUT_MS * 3));

    expect(screen.getByTitle("Cafe")).toBeInTheDocument();
    expect(screen.queryByText("Preview not available")).not.toBeInTheDocument();
  });
});
