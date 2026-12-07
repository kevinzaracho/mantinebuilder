import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { copyText, downloadText } from "./browser";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("copyText", () => {
  it("uses the clipboard API when it works", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    await expect(copyText("hello")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("hello");
  });

  it("falls back to selecting a hidden field when the API is missing", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    const execCommand = vi.fn<(command: string) => boolean>().mockReturnValue(true);
    document.execCommand = execCommand;

    await expect(copyText("hello")).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("resolves to false when nothing can copy", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    document.execCommand = vi.fn<(command: string) => boolean>().mockReturnValue(false);

    await expect(copyText("hello")).resolves.toBe(false);
  });
});

describe("downloadText", () => {
  it("clicks a temporary anchor with the file name and removes it", () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>().mockReturnValue("blob:file");
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    const clicked: { download: string; href: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ download: this.download, href: this.href });
    });

    downloadText("Home.tsx", "export {}");

    expect(clicked).toEqual([{ download: "Home.tsx", href: "blob:file" }]);
    expect(document.querySelector("a[download]")).toBeNull();
    expect(createObjectURL.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
  });
});
