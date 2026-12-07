import { afterEach, describe, it, expect, vi } from "vite-plus/test";
import type { PageNode } from "@shared/schemas";
import { installFakeApi, type FakeApiRoute } from "@features/sharing/test/test-utils";
import { createStarterProject, editorPathFor, withFreshNodeIds } from "./create-starter-project";

const localMocks = vi.hoisted(() => ({
  createProject: vi.fn<(name: string) => Promise<{ id: string; name: string }>>(async () => ({
    id: "l9",
    name: "Draft",
  })),
  createTheme: vi.fn<(...args: unknown[]) => Promise<{ id: string }>>(async () => ({ id: "lt9" })),
  createPage: vi.fn<(...args: unknown[]) => Promise<{ id: string }>>(async () => ({ id: "lp9" })),
  updatePage: vi.fn<(...args: unknown[]) => Promise<{ id: string }>>(async () => ({ id: "lp9" })),
}));

vi.mock("@lib/storage", () => ({
  localProjects: { create: localMocks.createProject },
  localThemes: { create: localMocks.createTheme },
  localPages: { create: localMocks.createPage, update: localMocks.updatePage },
}));

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";

function template(): PageNode[] {
  return [
    {
      id: UUID_A,
      type: "Container",
      props: {},
      children: [{ id: UUID_B, type: "Text", props: { children: "Hi" } }],
    },
  ] as PageNode[];
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("withFreshNodeIds", () => {
  it("gives every node a new id and keeps the tree the same", () => {
    const fresh = withFreshNodeIds(template());
    const [container] = fresh;
    const child = container.children?.[0];

    expect(container.id).not.toBe(UUID_A);
    expect(child?.id).not.toBe(UUID_B);
    expect(child?.id).not.toBe(container.id);
    expect(container.type).toBe("Container");
    expect(child?.props).toEqual({ children: "Hi" });
  });

  it("maps an id that appears twice to the same new id", () => {
    const repeated = [{ id: UUID_A, type: "Box", props: { ref: UUID_A } }] as unknown as PageNode[];
    const [node] = withFreshNodeIds(repeated);
    expect(node.id).not.toBe(UUID_A);
    expect((node.props as Record<string, unknown>).ref).toBe(UUID_A);
  });

  it("returns an empty list for a blank page", () => {
    expect(withFreshNodeIds([])).toEqual([]);
  });
});

describe("createStarterProject", () => {
  it("creates the project, its default theme, a home page with the template, and sets it as home", async () => {
    const { calls } = installFakeApi([
      {
        method: "POST",
        path: /^\/projects\/new$/,
        handle: () => ({ status: 201, body: { id: "p9", name: "Shop" } }),
      },
      {
        method: "POST",
        path: /^\/projects\/themes\/new$/,
        handle: () => ({ status: 201, body: { id: "t9" } }),
      },
      {
        method: "POST",
        path: /^\/pages\/new$/,
        handle: () => ({ status: 201, body: { id: "pg9" } }),
      },
      // The shared fake only types GET/POST/PATCH/DELETE; the set-home route is a PUT.
      {
        method: "PUT",
        path: /^\/projects\/set-home$/,
        handle: () => ({ body: { homePageId: "pg9" } }),
      } as unknown as FakeApiRoute,
    ]);

    const result = await createStarterProject({
      name: "Shop",
      themeName: "Default theme",
      pageName: "Home",
      nodes: template(),
      isLocal: false,
    });

    expect(result).toEqual({ projectId: "p9", pageId: "pg9", isLocal: false });
    expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
      "POST /projects/new",
      "POST /projects/themes/new",
      "POST /pages/new",
      "PUT /projects/set-home",
    ]);
    expect(calls[1].body).toMatchObject({
      projectId: "p9",
      name: "Default theme",
      setAsCurrentTheme: true,
    });
    expect(calls[2].body).toMatchObject({ projectId: "p9", name: "Home" });
    expect((calls[2].body as { nodesJson: PageNode[] }).nodesJson[0].id).not.toBe(UUID_A);
    expect(calls[3].body).toEqual({ projectId: "p9", pageId: "pg9" });
    expect(editorPathFor(result)).toBe("/project/p9/page/pg9");
  });

  it("creates a guest project in this browser, with the same starter shape", async () => {
    const result = await createStarterProject({
      name: "Draft",
      themeName: "Default theme",
      pageName: "Home",
      nodes: template(),
      isLocal: true,
    });

    expect(result).toEqual({ projectId: "l9", pageId: "lp9", isLocal: true });
    expect(localMocks.createTheme).toHaveBeenCalledWith("l9", "Default theme", {});
    expect(localMocks.createPage).toHaveBeenCalledWith("l9", "Home");
    expect(localMocks.updatePage).toHaveBeenCalledWith("l9", "lp9", {
      nodesJson: expect.any(Array),
    });
    expect(editorPathFor(result)).toBe("/project/l9/page/lp9?local=true");
  });
});
