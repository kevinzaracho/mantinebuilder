import { describe, it, expect } from "vite-plus/test";
import { detectShortcutPlatform, isEditableTarget, parseShortcut, shortcutLabels } from "./format";
import { collectShortcuts, SHORTCUT_AREAS, type ShortcutDefinition } from "./registry";

describe("shortcut labels", () => {
  it("parses Mantine-style key strings", () => {
    expect(parseShortcut("mod+shift+z")).toEqual(["mod", "shift", "z"]);
    expect(parseShortcut("mod + K")).toEqual(["mod", "K"]);
    expect(parseShortcut("?")).toEqual(["?"]);
  });

  it("uses symbols on macOS and words elsewhere", () => {
    expect(shortcutLabels("mod+shift+z", "mac")).toEqual(["⌘", "⇧", "Z"]);
    expect(shortcutLabels("mod+shift+z", "other")).toEqual(["Ctrl", "Shift", "Z"]);
    expect(shortcutLabels("delete", "other")).toEqual(["Delete"]);
    expect(shortcutLabels("mod+enter", "mac")).toEqual(["⌘", "↩"]);
  });

  it("detects macOS and iOS from the platform, and everything else as other", () => {
    expect(detectShortcutPlatform({ platform: "MacIntel" })).toBe("mac");
    expect(detectShortcutPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)" })).toBe(
      "mac",
    );
    expect(detectShortcutPlatform({ platform: "Win32", userAgent: "Windows NT 10.0" })).toBe(
      "other",
    );
    expect(detectShortcutPlatform({})).toBe("other");
  });
});

describe("isEditableTarget", () => {
  it("is true for fields where typing is expected", () => {
    expect(isEditableTarget(document.createElement("input"))).toBe(true);
    expect(isEditableTarget(document.createElement("textarea"))).toBe(true);
    const editable = document.createElement("div");
    editable.setAttribute("role", "textbox");
    expect(isEditableTarget(editable)).toBe(true);
  });

  it("is false for buttons, the body and missing targets", () => {
    expect(isEditableTarget(document.createElement("button"))).toBe(false);
    expect(isEditableTarget(document.body)).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe("collectShortcuts", () => {
  const def = (id: string, area: ShortcutDefinition["area"], keys = "x"): ShortcutDefinition => ({
    id,
    area,
    keys,
    label: `shortcuts.items.${id}`,
  });

  it("keeps the first declaration of an id and sorts by area", () => {
    const flat = collectShortcuts([
      {
        owner: Symbol("a"),
        definitions: [def("editor.save", "editor", "mod+s"), def("global.palette", "global")],
      },
      { owner: Symbol("b"), definitions: [def("editor.save", "editor", "mod+x")] },
    ]);

    expect(flat.map((item) => item.id)).toEqual(["global.palette", "editor.save"]);
    expect(flat.find((item) => item.id === "editor.save")?.keys).toBe("mod+s");
    expect(SHORTCUT_AREAS.indexOf("global")).toBeLessThan(SHORTCUT_AREAS.indexOf("editor"));
  });
});
