import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { buildProjectFiles, type ProjectSnapshot } from "../lib/project";
import { renderWithProviders, sampleNodes } from "../test-utils";
import type { ExportTarget } from "../types";
import { ProjectExportTab } from "./ProjectExportTab";

const mocks = vi.hoisted(() => ({
  useProjectExport: vi.fn<() => unknown>(),
  openProject: vi.fn<(project: unknown, options: unknown) => void>(),
  notify: vi.fn<(options: { message: string }) => void>(),
}));

vi.mock("../hooks/useProjectExport", () => ({ useProjectExport: mocks.useProjectExport }));
vi.mock("@stackblitz/sdk", () => ({ default: { openProject: mocks.openProject } }));
vi.mock("@mantine/notifications", () => ({ notifications: { show: mocks.notify } }));

const target: ExportTarget = {
  projectId: "project-1",
  isLocalProject: false,
  initialTab: "project",
};

const snapshot: ProjectSnapshot = {
  name: "Demo app",
  themeName: "Brand",
  theme: { primaryColor: "violet" },
  pages: [
    { id: "p1", name: "Home", nodes: sampleNodes, settings: null },
    { id: "p2", name: "Pricing", nodes: sampleNodes, settings: null },
  ],
  fonts: [],
};
const readyState = {
  status: "ready" as const,
  snapshot,
  files: buildProjectFiles(snapshot),
};

const createObjectURL = vi.fn<(blob: Blob) => string>();
const downloads: string[] = [];

function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

beforeEach(() => {
  createObjectURL.mockReset().mockReturnValue("blob:project");
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = vi.fn<(url: string) => void>();
  downloads.length = 0;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  mocks.openProject.mockReset();
  mocks.notify.mockReset();
  mocks.useProjectExport.mockReturnValue(readyState);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ProjectExportTab states", () => {
  it("keeps the buttons disabled while the project is being collected", () => {
    mocks.useProjectExport.mockReturnValue({ status: "loading" });
    renderWithProviders(<ProjectExportTab target={target} />);

    expect(screen.getByRole("button", { name: "Download .zip" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Open in StackBlitz" })).toBeDisabled();
  });

  it("summarizes the project and lists its files", () => {
    renderWithProviders(<ProjectExportTab target={target} />);

    expect(screen.getByText('2 pages and the theme "Brand"')).toBeInTheDocument();
    const list = screen.getByTestId("export-project-files");
    expect(list).toHaveTextContent("package.json");
    expect(list).toHaveTextContent("src/pages/Home.tsx");
    expect(list).toHaveTextContent("src/theme.ts");
  });

  it("shows an error when the project cannot be read", () => {
    mocks.useProjectExport.mockReturnValue({ status: "error" });
    renderWithProviders(<ProjectExportTab target={target} />);

    expect(screen.getByText(/could not load the data to export/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download .zip" })).toBeDisabled();
  });
});

describe("ProjectExportTab zip", () => {
  it("downloads a zip of the whole project", async () => {
    renderWithProviders(<ProjectExportTab target={target} />);

    fireEvent.click(screen.getByRole("button", { name: "Download .zip" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(downloads).toEqual(["demo-app.zip"]);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("application/zip");
    expect(blob.size).toBeGreaterThan(0);
    const bytes = await readBytes(blob);
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x50, 0x4b]); // "PK"
  });

  it("tells the user when the zip cannot be built", () => {
    createObjectURL.mockImplementation(() => {
      throw new Error("no blob urls");
    });
    renderWithProviders(<ProjectExportTab target={target} />);

    fireEvent.click(screen.getByRole("button", { name: "Download .zip" }));

    expect(mocks.notify).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining("build the .zip") }),
    );
  });
});

describe("ProjectExportTab StackBlitz", () => {
  it("opens the project with the node template", async () => {
    renderWithProviders(<ProjectExportTab target={target} />);

    fireEvent.click(screen.getByRole("button", { name: "Open in StackBlitz" }));

    await waitFor(() => expect(mocks.openProject).toHaveBeenCalledTimes(1));
    const [project, options] = mocks.openProject.mock.calls[0] ?? [];
    expect(project).toMatchObject({ title: "Demo app", template: "node" });
    expect(Object.keys((project as { files: object }).files)).toEqual(
      Object.keys(readyState.files),
    );
    expect((project as { files: Record<string, string> }).files["package.json"]).toContain(
      '"vite"',
    );
    expect(options).toMatchObject({ openFile: "src/App.tsx", newWindow: true });
  });

  it("tells the user when StackBlitz cannot be opened", async () => {
    mocks.openProject.mockImplementation(() => {
      throw new Error("blocked");
    });
    renderWithProviders(<ProjectExportTab target={target} />);

    fireEvent.click(screen.getByRole("button", { name: "Open in StackBlitz" }));

    await waitFor(() =>
      expect(mocks.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining("StackBlitz could not be opened"),
        }),
      ),
    );
  });
});
