import { describe, it, expect, vi } from "vite-plus/test";
import type { SpotlightActionData, SpotlightActionGroupData } from "@mantine/spotlight";
import {
  buildPaletteGroups,
  MAX_PALETTE_PROJECTS,
  type PaletteHandlers,
  type PaletteInput,
} from "./palette-actions";

// Labels are returned as their keys, so the assertions name the keys, not the English copy.
const t = (key: string) => key;

function handlers(): PaletteHandlers {
  return {
    navigate: vi.fn<(to: string) => void>(),
    newProject: vi.fn<() => void>(),
    createWithAi: vi.fn<() => void>(),
    askAi: vi.fn<() => void>(),
    newPage: vi.fn<(projectId: string, isLocal: boolean) => void>(),
    newTheme: vi.fn<(projectId: string, isLocal: boolean) => void>(),
    showShortcuts: vi.fn<() => void>(),
    toggleColorScheme: vi.fn<() => void>(),
    setLanguage: vi.fn<(language: "en" | "es") => void>(),
    signOut: vi.fn<() => void>(),
  };
}

function input(overrides: Partial<PaletteInput> & { handlers: PaletteHandlers }): PaletteInput {
  return {
    t,
    authenticated: true,
    projects: [],
    current: null,
    pages: [],
    themes: [],
    ...overrides,
  };
}

function groups(list: ReturnType<typeof buildPaletteGroups>) {
  return list as SpotlightActionGroupData[];
}

function actionIds(list: ReturnType<typeof buildPaletteGroups>): string[] {
  return groups(list).flatMap((group) =>
    group.actions.map((action) => (action as SpotlightActionData).id),
  );
}

function find(list: ReturnType<typeof buildPaletteGroups>, id: string): SpotlightActionData {
  const match = actionIds(list).includes(id)
    ? groups(list)
        .flatMap((group) => group.actions as SpotlightActionData[])
        .find((action) => action.id === id)
    : undefined;
  if (!match) throw new Error(`no action ${id}`);
  return match;
}

describe("buildPaletteGroups", () => {
  it("offers AI actions to signed-in people only", () => {
    const signedIn = actionIds(buildPaletteGroups(input({ handlers: handlers() })));
    const guest = actionIds(
      buildPaletteGroups(input({ handlers: handlers(), authenticated: false })),
    );

    expect(signedIn).toEqual(
      expect.arrayContaining(["action.create-with-ai", "action.ask-ai", "action.sign-out"]),
    );
    expect(guest).not.toContain("action.create-with-ai");
    expect(guest).not.toContain("action.ask-ai");
    expect(guest).not.toContain("action.sign-out");
  });

  it("asks AI inside a page editor and starts a new project elsewhere", () => {
    const h = handlers();
    const inPage = buildPaletteGroups(
      input({
        handlers: h,
        current: { projectId: "p1", projectName: "Shop", isLocal: false, pageId: "pg1" },
      }),
    );
    find(inPage, "action.ask-ai").onClick?.(new MouseEvent("click") as never);
    expect(h.askAi).toHaveBeenCalledTimes(1);
    expect(h.createWithAi).not.toHaveBeenCalled();

    const h2 = handlers();
    const elsewhere = buildPaletteGroups(input({ handlers: h2 }));
    find(elsewhere, "action.ask-ai").onClick?.(new MouseEvent("click") as never);
    expect(h2.createWithAi).toHaveBeenCalledTimes(1);
    expect(h2.askAi).not.toHaveBeenCalled();
  });

  it("builds local project paths with the local flag and keeps project actions to the current project", () => {
    const h = handlers();
    const list = buildPaletteGroups(
      input({
        handlers: h,
        projects: [{ id: "l1", name: "Draft", isLocal: true }],
        current: { projectId: "l1", projectName: "Draft", isLocal: true, pageId: null },
        pages: [{ id: "pg1", name: "Home" }],
        themes: [{ id: "t1", name: "Brand" }],
      }),
    );

    find(list, "project.l1").onClick?.(new MouseEvent("click") as never);
    expect(h.navigate).toHaveBeenLastCalledWith("/project/l1?local=true");

    find(list, "page.pg1").onClick?.(new MouseEvent("click") as never);
    expect(h.navigate).toHaveBeenLastCalledWith("/project/l1/page/pg1?local=true");

    find(list, "theme.t1").onClick?.(new MouseEvent("click") as never);
    expect(h.navigate).toHaveBeenLastCalledWith("/project/l1/editor/theme/t1?local=true");

    find(list, "action.new-page").onClick?.(new MouseEvent("click") as never);
    expect(h.newPage).toHaveBeenLastCalledWith("l1", true);
  });

  it("does not list project actions outside a project", () => {
    const ids = actionIds(buildPaletteGroups(input({ handlers: handlers() })));
    expect(ids).not.toContain("action.new-page");
    expect(ids).not.toContain("action.new-theme");
  });

  it("caps the project list and leaves out empty groups", () => {
    const projects = Array.from({ length: MAX_PALETTE_PROJECTS + 5 }, (_, index) => ({
      id: `p${index}`,
      name: `Project ${index}`,
      isLocal: false,
    }));
    const list = buildPaletteGroups(
      input({ handlers: handlers(), projects, pages: [], themes: [] }),
    );
    const projectGroup = groups(list).find(
      (group) => group.group === "common:palette.groups.projects",
    );

    expect(projectGroup?.actions).toHaveLength(MAX_PALETTE_PROJECTS);
    expect(groups(list).map((group) => group.group)).not.toContain("common:palette.groups.pages");
  });

  it("changes the language through the handler", () => {
    const h = handlers();
    const list = buildPaletteGroups(input({ handlers: h }));
    find(list, "action.language-es").onClick?.(new MouseEvent("click") as never);
    expect(h.setLanguage).toHaveBeenCalledWith("es");
  });
});
