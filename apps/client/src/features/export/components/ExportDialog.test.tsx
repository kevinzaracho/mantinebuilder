import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ExportTarget } from "../types";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { renderWithProviders, sampleNodes, visibleCode } from "../test-utils";
import { ExportDialog } from "./ExportDialog";

const mocks = vi.hoisted(() => ({
  useExportPageList: vi.fn<() => unknown>(),
  usePageSource: vi.fn<(target: ExportTarget, pageId: string | undefined) => unknown>(),
  useThemeSource: vi.fn<() => unknown>(),
  useProjectExport: vi.fn<() => unknown>(),
}));

vi.mock("../hooks/useExportSources", () => ({
  useExportPageList: mocks.useExportPageList,
  usePageSource: mocks.usePageSource,
  useThemeSource: mocks.useThemeSource,
  useExportProjectName: () => "Demo project",
}));

vi.mock("../hooks/useProjectExport", () => ({
  useProjectExport: mocks.useProjectExport,
}));

const target: ExportTarget = {
  projectId: "project-1",
  isLocalProject: false,
  pageId: "page-1",
  initialTab: "page",
};

const writeText = vi.fn<(text: string) => Promise<void>>();
const createObjectURL = vi.fn<(blob: Blob) => string>();
const downloads: { name: string }[] = [];

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  localStorage.clear();
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

  createObjectURL.mockReset().mockReturnValue("blob:export");
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = vi.fn<(url: string) => void>();
  downloads.length = 0;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push({ name: this.download });
  });

  mocks.useExportPageList.mockReturnValue({
    pages: [
      { id: "page-1", name: "Landing page" },
      { id: "page-2", name: "Pricing" },
    ],
    isPending: false,
    isError: false,
  });
  mocks.usePageSource.mockReturnValue({
    status: "ready",
    value: { id: "page-1", name: "Landing page", nodes: sampleNodes, settings: null },
  });
  mocks.useThemeSource.mockReturnValue({
    status: "ready",
    value: { name: "Brand", theme: { primaryColor: "violet" } },
  });
  mocks.useProjectExport.mockReturnValue({ status: "loading" });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ExportDialog page tab", () => {
  it("renders the generated code for the page", async () => {
    renderWithProviders(<ExportDialog target={target} />);

    expect(await screen.findByText("src/pages/LandingPage.tsx")).toBeInTheDocument();
    await waitFor(() => expect(visibleCode()).toContain("export function LandingPage"));
    expect(visibleCode()).toContain("<Button");
    expect(visibleCode()).toContain("Hello export");
    expect(mocks.usePageSource).toHaveBeenCalledWith(target, "page-1");
  });

  it("highlights the code once the highlighter has loaded, with line numbers", async () => {
    const { container } = renderWithProviders(<ExportDialog target={target} />);

    await waitFor(() => expect(container.querySelector(".hljs-keyword")).not.toBeNull());
    expect(visibleCode()).toContain("export function LandingPage");
    // JSX tags are highlighted too, and every line has a number.
    expect(container.querySelector(".hljs-tag .hljs-name")).not.toBeNull();
    const lineCount = visibleCode().split("\n").length;
    expect(screen.getByText(String(lineCount))).toBeInTheDocument();
  });

  it("lists the dependencies with an install command", async () => {
    renderWithProviders(<ExportDialog target={target} />);

    const dependencies = await screen.findByTestId("export-dependencies");
    expect(dependencies).toHaveTextContent(/pnpm add @mantine\/core@\d+\.\d+\.\d+/);

    fireEvent.click(screen.getByRole("button", { name: "Copy command" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]?.[0]).toMatch(/^pnpm add @mantine\/core@/);
  });

  it("switches between TSX and JSX", async () => {
    renderWithProviders(<ExportDialog target={target} />);
    expect(await screen.findByRole("tab", { name: /Page \(TSX\)/ })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("JSX"));

    expect(await screen.findByText("src/pages/LandingPage.jsx")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Page \(JSX\)/ })).toBeInTheDocument();
  });

  it("lets you pick another page of the project", async () => {
    renderWithProviders(<ExportDialog target={target} />);

    const [input] = await screen.findAllByLabelText("Page to export");
    fireEvent.click(input as HTMLElement);
    fireEvent.click(await screen.findByRole("option", { name: "Pricing" }));

    await waitFor(() => expect(mocks.usePageSource).toHaveBeenLastCalledWith(target, "page-2"));
  });

  it("explains when the page cannot be read", async () => {
    mocks.usePageSource.mockReturnValue({ status: "error" });
    renderWithProviders(<ExportDialog target={target} />);

    expect(await screen.findByText(/could not load the data to export/i)).toBeInTheDocument();
  });
});

describe("ExportDialog copy", () => {
  it("copies the code and confirms it", async () => {
    renderWithProviders(<ExportDialog target={target} />);
    await waitFor(() => expect(visibleCode()).toContain("export function LandingPage"));

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0]?.[0] ?? "";
    expect(copied).toContain("export function LandingPage");
    expect(copied).toContain("<Button");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Copied to the clipboard");
  });

  it("falls back to the selection copy when the clipboard API refuses", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const execCommand = vi.fn<(command: string) => boolean>().mockReturnValue(true);
    document.execCommand = execCommand;
    renderWithProviders(<ExportDialog target={target} />);

    fireEvent.click(await screen.findByRole("button", { name: "Copy" }));

    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(execCommand).toHaveBeenCalledWith("copy");
  });
});

describe("ExportDialog download", () => {
  it("downloads the code as a file named after the component", async () => {
    renderWithProviders(<ExportDialog target={target} />);

    fireEvent.click(await screen.findByRole("button", { name: "Download LandingPage.tsx" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(downloads).toEqual([{ name: "LandingPage.tsx" }]);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(await readBlob(blob)).toContain("export function LandingPage");
  });
});

describe("ExportDialog tabs", () => {
  it("switches between Page, Theme and Project", async () => {
    renderWithProviders(<ExportDialog target={target} />);

    expect(await screen.findByText("src/pages/LandingPage.tsx")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Theme" }));
    expect(await screen.findByText("src/theme.ts")).toBeInTheDocument();
    await waitFor(() => expect(visibleCode()).toContain("createTheme("));
    expect(visibleCode()).toContain("violet");
    expect(screen.queryByText("src/pages/LandingPage.tsx")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Project" }));
    expect(await screen.findByRole("button", { name: "Download .zip" })).toBeInTheDocument();
    expect(screen.queryByText("src/theme.ts")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Page/ }));
    expect(await screen.findByText("src/pages/LandingPage.tsx")).toBeInTheDocument();
  });

  it("opens on the tab the dialog was opened for", async () => {
    renderWithProviders(<ExportDialog target={{ ...target, initialTab: "theme" }} />);

    expect(await screen.findByText("src/theme.ts")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Theme" })).toHaveAttribute("aria-selected", "true");
  });

  it("exports the theme as JavaScript when JS is chosen", async () => {
    renderWithProviders(<ExportDialog target={{ ...target, initialTab: "theme" }} />);

    fireEvent.click(await screen.findByLabelText("JS"));

    expect(await screen.findByText("src/theme.js")).toBeInTheDocument();
  });
});

describe("ExportDialog accessibility", () => {
  it("has no axe violations and no unnamed buttons on the page and theme tabs", async () => {
    renderWithProviders(<ExportDialog target={target} />);
    await screen.findByRole("tab", { name: "Theme" });
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);

    fireEvent.click(screen.getByRole("tab", { name: "Theme" }));
    expect(await screen.findByText("src/theme.ts")).toBeInTheDocument();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
