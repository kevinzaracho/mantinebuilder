import { describe, expect, it } from "vite-plus/test";
import {
  applyPageOps,
  applyThemeOps,
  canonicalNode,
  findNode,
  type AnyOp,
  type PageDoc,
  type PageOp,
} from "@mantinebuilder/collab";
import { deepFreeze } from "../testing/freeze";
import {
  BUTTON_ID,
  GROUP_ID,
  ICON_ID,
  ROOT_ID,
  TITLE_ID,
  fixtureCatalog,
  samplePage,
  sampleTheme,
  sequentialIds,
} from "../testing/fixtures";
import { runTool, type ToolEnvironment, type ToolOutcome, type ToolState } from "./execute";

function env(overrides: Partial<ToolEnvironment> = {}): ToolEnvironment {
  return { catalog: fixtureCatalog(), createId: sequentialIds(), ...overrides };
}

function run(
  name: string,
  input: unknown,
  page: PageDoc = samplePage(),
  theme = sampleTheme(),
  e = env(),
): ToolOutcome {
  const state: ToolState = { page, theme };
  return runTool(name, input, state, e);
}

function expectOk(outcome: ToolOutcome): Extract<ToolOutcome, { ok: true }> {
  if (!outcome.ok) {
    throw new Error(`expected success, got: ${outcome.error}`);
  }
  return outcome;
}

function expectError(outcome: ToolOutcome): string {
  if (outcome.ok) {
    throw new Error("expected an error");
  }
  return outcome.error;
}

/** Applies page ops to a doc, the way the editor does, and returns the new doc. */
function apply(page: PageDoc, ops: AnyOp[]): PageDoc {
  return applyPageOps(page, ops as PageOp[]);
}

describe("unknown and invalid tool calls", () => {
  it("rejects an unknown tool name", () => {
    expect(expectError(run("explode_page", {}))).toContain('Unknown tool "explode_page"');
  });

  it("rejects input with extra keys (strict schemas)", () => {
    const error = expectError(run("get_page", { nodeId: ROOT_ID, extra: true }));
    expect(error).toContain("Invalid input for get_page");
  });

  it("names the failing field", () => {
    const error = expectError(run("insert_nodes", { parentId: null }));
    expect(error).toContain("nodes");
  });
});

describe("get_page", () => {
  it("returns an outline with ids, text, slots and children", () => {
    const outcome = expectOk(run("get_page", {}));
    const result = outcome.result as {
      nodeCount: number;
      nodes: Array<{ id: string; children?: unknown[] }>;
      truncated: boolean;
    };
    expect(outcome.ops).toEqual([]);
    expect(result.nodeCount).toBe(5);
    expect(result.truncated).toBe(false);
    expect(result.nodes.map((node) => node.id)).toEqual([ROOT_ID, GROUP_ID]);
    const serialized = JSON.stringify(result);
    expect(serialized).toContain("Welcome to the shop");
    expect(serialized).toContain('"slots"');
    expect(serialized).toContain(ICON_ID);
  });

  it("reads one subtree with nodeId", () => {
    const outcome = expectOk(run("get_page", { nodeId: ROOT_ID }));
    const result = outcome.result as { nodes: Array<{ id: string }> };
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0]?.id).toBe(ROOT_ID);
  });

  it("fails for an unknown node", () => {
    expect(expectError(run("get_page", { nodeId: "missing" }))).toContain(
      "No node with id missing",
    );
  });

  it("truncates very large pages instead of failing", () => {
    const children = Array.from({ length: 400 }, () => ({
      id: "x",
      type: "Text",
      props: { children: "a" },
    }));
    const page: PageDoc = { nodes: [{ id: ROOT_ID, type: "Stack", children }] };
    const outcome = expectOk(run("get_page", {}, page));
    expect((outcome.result as { truncated: boolean }).truncated).toBe(true);
  });
});

describe("insert_nodes", () => {
  it("appends nodes to the root with generated ids and returns the refs", () => {
    const page = samplePage();
    const outcome = expectOk(
      run(
        "insert_nodes",
        {
          parentId: null,
          nodes: [{ type: "Title", ref: "heading", props: { children: "Hi", order: 2 } }],
        },
        page,
      ),
    );
    expect(outcome.ops).toHaveLength(1);
    expect(outcome.ops[0]).toMatchObject({ t: "node.insert", parentId: null, index: 2 });
    const refs = (outcome.result as { refs: Record<string, string> }).refs;
    expect(refs["heading"]).toBeDefined();
    const next = apply(page, outcome.ops);
    expect(findNode(next, refs["heading"] as string)?.props).toEqual({ children: "Hi", order: 2 });
  });

  it("inserts at an index inside a container", () => {
    const page = samplePage();
    const outcome = expectOk(
      run(
        "insert_nodes",
        { parentId: ROOT_ID, index: 0, nodes: [{ type: "Text", props: { children: "Intro" } }] },
        page,
      ),
    );
    const next = apply(page, outcome.ops);
    expect(next.nodes[0]?.children?.[0]?.props?.["children"]).toBe("Intro");
    expect(next.nodes[0]?.children).toHaveLength(3);
  });

  it("clamps an index that is past the end", () => {
    const page = samplePage();
    const outcome = expectOk(
      run("insert_nodes", { parentId: ROOT_ID, index: 99, nodes: [{ type: "Text" }] }, page),
    );
    expect(outcome.ops[0]).toMatchObject({ index: 2 });
  });

  it("nests children and slot nodes, and generates an id for each", () => {
    const outcome = expectOk(
      run("insert_nodes", {
        parentId: null,
        nodes: [
          {
            type: "Stack",
            props: { gap: "lg" },
            children: [
              { type: "Title", props: { children: "Plans" } },
              {
                type: "Button",
                props: {
                  children: "Choose",
                  rightSection: { type: "TablerIcon", props: { icon: "IconStar" } },
                },
              },
            ],
          },
        ],
      }),
    );
    const inserted = (outcome.ops[0] as Extract<PageOp, { t: "node.insert" }>).node;
    expect(inserted.children).toHaveLength(2);
    const button = inserted.children?.[1];
    expect(button?.props?.["rightSection"]).toMatchObject({
      type: "TablerIcon",
      props: { icon: "IconStar" },
    });
    const slot = button?.props?.["rightSection"] as { id?: unknown } | undefined;
    expect(typeof slot?.id).toBe("string");
  });

  it("drops empty props and children so nodes are canonical", () => {
    const outcome = expectOk(
      run("insert_nodes", { parentId: null, nodes: [{ type: "Box", props: {} }] }),
    );
    const node = (outcome.ops[0] as Extract<PageOp, { t: "node.insert" }>).node;
    expect(node).toEqual({ id: node.id, type: "Box" });
    expect(canonicalNode(node)).toEqual(node);
  });

  it("refuses the whole batch when a node has an unknown type", () => {
    const error = expectError(
      run("insert_nodes", { parentId: null, nodes: [{ type: "Title" }, { type: "Sparkle" }] }),
    );
    expect(error).toContain("Nothing was inserted");
    expect(error).toContain('unknown component type "Sparkle"');
  });

  it("reports unknown props with a pointer to get_component_docs", () => {
    const error = expectError(
      run("insert_nodes", { parentId: null, nodes: [{ type: "Title", props: { glow: true } }] }),
    );
    expect(error).toContain('unknown prop "glow" on Title');
    expect(error).toContain("get_component_docs");
  });

  it("checks select values against the options", () => {
    const error = expectError(
      run("insert_nodes", {
        parentId: null,
        nodes: [{ type: "Button", props: { variant: "neon" } }],
      }),
    );
    expect(error).toContain('"neon" is not one of filled, light, outline');
  });

  it("checks numberSelect values and boolean types", () => {
    expect(
      expectError(
        run("insert_nodes", {
          parentId: null,
          nodes: [{ type: "SimpleGrid", props: { cols: 9 } }],
        }),
      ),
    ).toContain("9 is not one of 1, 2, 3");
    expect(
      expectError(
        run("insert_nodes", {
          parentId: null,
          nodes: [{ type: "Paper", props: { withBorder: "yes" } }],
        }),
      ),
    ).toContain("expects true or false");
  });

  it("accepts structured values for combobox data and gradients", () => {
    expectOk(
      run("insert_nodes", {
        parentId: null,
        nodes: [{ type: "Select", props: { data: ["Small", "Large"] } }],
      }),
    );
    expectOk(
      run("insert_nodes", {
        parentId: null,
        nodes: [{ type: "Button", props: { gradient: { from: "indigo", to: "cyan", deg: 90 } } }],
      }),
    );
  });

  it("rejects icon names that are not in the icon list", () => {
    const error = expectError(
      run("insert_nodes", {
        parentId: null,
        nodes: [{ type: "TablerIcon", props: { icon: "IconMagic" } }],
      }),
    );
    expect(error).toContain('unknown icon "IconMagic"');
  });

  it("accepts any icon when the catalog has no icon list", () => {
    const catalog = fixtureCatalog({ icons: false });
    const outcome = run(
      "insert_nodes",
      { parentId: null, nodes: [{ type: "TablerIcon", props: { icon: "IconMagic" } }] },
      samplePage(),
      sampleTheme(),
      env({ catalog }),
    );
    expectOk(outcome);
  });

  it("rejects a slot prop that is not a node", () => {
    const error = expectError(
      run("insert_nodes", {
        parentId: null,
        nodes: [{ type: "Button", props: { leftSection: "IconStar" } }],
      }),
    );
    expect(error).toContain("a slot prop takes a node object");
  });

  it("never lets a prototype key pollute the object model", () => {
    const polluting = JSON.parse('{"type":"Title","props":{"__proto__":{"polluted":true}}}') as {
      type: string;
    };
    const outcome = expectOk(run("insert_nodes", { parentId: null, nodes: [polluting] }));
    const node = (outcome.ops[0] as Extract<PageOp, { t: "node.insert" }>).node;
    expect(node.props ?? {}).not.toHaveProperty("__proto__");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  it("refuses a parent that does not exist", () => {
    expect(
      expectError(run("insert_nodes", { parentId: "nope", nodes: [{ type: "Text" }] })),
    ).toContain("Parent nope does not exist");
  });

  it("refuses nesting deeper than the limit", () => {
    let spec: { type: string; children?: unknown[] } = { type: "Box" };
    for (let depth = 0; depth < 41; depth += 1) {
      spec = { type: "Box", children: [spec] };
    }
    const error = expectError(run("insert_nodes", { parentId: null, nodes: [spec] }));
    expect(error).toContain("nesting deeper than 40 levels");
  });

  it("rejects an empty node list and a ref used twice", () => {
    expect(expectError(run("insert_nodes", { parentId: null, nodes: [] }))).toContain("nodes");
    expect(
      expectError(
        run("insert_nodes", {
          parentId: null,
          nodes: [
            { type: "Text", ref: "a" },
            { type: "Text", ref: "a" },
          ],
        }),
      ),
    ).toContain('duplicate ref "a"');
  });
});

describe("update_node", () => {
  it("sets and unsets props", () => {
    const page = samplePage();
    const outcome = expectOk(
      run(
        "update_node",
        { nodeId: BUTTON_ID, props: { fullWidth: true }, unsetProps: ["variant"] },
        page,
      ),
    );
    const next = apply(page, outcome.ops);
    expect(findNode(next, BUTTON_ID)?.props).toMatchObject({
      fullWidth: true,
      children: "Buy now",
    });
    expect(findNode(next, BUTTON_ID)?.props).not.toHaveProperty("variant");
  });

  it("changes text through the children prop", () => {
    const page = samplePage();
    const outcome = expectOk(run("update_node", { nodeId: TITLE_ID, text: "Changed" }, page));
    const next = apply(page, outcome.ops);
    expect(findNode(next, TITLE_ID)?.props?.["children"]).toBe("Changed");
  });

  it("refuses text on a component whose children is a slot", () => {
    const page: PageDoc = { nodes: [{ id: ROOT_ID, type: "ActionIcon", children: [] }] };
    const error = expectError(run("update_node", { nodeId: ROOT_ID, text: "x" }, page));
    expect(error).toContain("ActionIcon has no text prop");
  });

  it("returns no ops when nothing changes", () => {
    const outcome = expectOk(run("update_node", { nodeId: TITLE_ID, unsetProps: ["c"] }));
    expect(outcome.ops).toHaveLength(1);
    const noop = expectOk(run("update_node", { nodeId: TITLE_ID, props: {} }));
    expect(noop.ops).toEqual([]);
    expect(noop.result).toEqual({ id: TITLE_ID, changed: false });
  });

  it("refuses a prop that is both set and unset", () => {
    expect(
      expectError(run("update_node", { nodeId: TITLE_ID, props: { c: "red" }, unsetProps: ["c"] })),
    ).toContain('prop "c" is both set and unset');
  });

  it("requires at least one change", () => {
    expect(expectError(run("update_node", { nodeId: TITLE_ID }))).toContain("give at least one");
  });

  it("fails for an unknown node", () => {
    expect(expectError(run("update_node", { nodeId: "nope", text: "x" }))).toContain(
      "No node with id nope",
    );
  });

  it("nests a new slot node when a slot prop is set", () => {
    const page = samplePage();
    const outcome = expectOk(
      run(
        "update_node",
        {
          nodeId: BUTTON_ID,
          props: { rightSection: { type: "TablerIcon", props: { icon: "IconHome" } } },
        },
        page,
      ),
    );
    const next = apply(page, outcome.ops);
    expect(findNode(next, BUTTON_ID)?.props?.["rightSection"]).toMatchObject({
      type: "TablerIcon",
    });
  });
});

describe("remove_nodes", () => {
  it("removes nodes and their subtrees", () => {
    const page = samplePage();
    const outcome = expectOk(run("remove_nodes", { nodeIds: [ROOT_ID] }, page));
    const next = apply(page, outcome.ops);
    expect(findNode(next, ROOT_ID)).toBeNull();
    expect(findNode(next, TITLE_ID)).toBeNull();
    expect(next.nodes.map((node) => node.id)).toEqual([GROUP_ID]);
  });

  it("refuses when an id is missing, and changes nothing", () => {
    const error = expectError(run("remove_nodes", { nodeIds: [TITLE_ID, "nope"] }));
    expect(error).toContain("No node with id nope");
  });
});

describe("move_node", () => {
  it("moves a node into another container", () => {
    const page = samplePage();
    const outcome = expectOk(
      run("move_node", { nodeId: GROUP_ID, parentId: ROOT_ID, index: 0 }, page),
    );
    const next = apply(page, outcome.ops);
    expect(next.nodes.map((node) => node.id)).toEqual([ROOT_ID]);
    expect(next.nodes[0]?.children?.[0]?.id).toBe(GROUP_ID);
  });

  it("refuses to move a node into its own subtree", () => {
    expect(
      expectError(run("move_node", { nodeId: ROOT_ID, parentId: TITLE_ID, index: 0 })),
    ).toContain("cannot move into itself");
    expect(
      expectError(run("move_node", { nodeId: ROOT_ID, parentId: ROOT_ID, index: 0 })),
    ).toContain("cannot move into itself");
  });

  it("refuses an unknown parent", () => {
    expect(
      expectError(run("move_node", { nodeId: GROUP_ID, parentId: "ghost", index: 0 })),
    ).toContain("does not exist");
  });
});

describe("replace_node", () => {
  it("replaces a node in place with a new subtree", () => {
    const page = samplePage();
    const outcome = expectOk(
      run(
        "replace_node",
        { nodeId: TITLE_ID, node: { type: "Text", props: { children: "Replaced" } } },
        page,
      ),
    );
    const next = apply(page, outcome.ops);
    expect(findNode(next, TITLE_ID)).toBeNull();
    const root = next.nodes[0];
    expect(root?.children?.[0]?.type).toBe("Text");
    expect(root?.children?.[0]?.props?.["children"]).toBe("Replaced");
    expect(root?.children).toHaveLength(2);
    expect(root?.children?.[1]?.id).toBe(BUTTON_ID);
  });

  it("replaces a slot node through the owner's props", () => {
    const page = samplePage();
    const outcome = expectOk(
      run(
        "replace_node",
        { nodeId: ICON_ID, node: { type: "TablerIcon", props: { icon: "IconUser" } } },
        page,
      ),
    );
    const next = apply(page, outcome.ops);
    expect(findNode(next, ICON_ID)).toBeNull();
    expect(findNode(next, BUTTON_ID)?.props?.["leftSection"]).toMatchObject({
      type: "TablerIcon",
      props: { icon: "IconUser" },
    });
  });

  it("fails without changes when the replacement is invalid", () => {
    expect(
      expectError(run("replace_node", { nodeId: TITLE_ID, node: { type: "Nope" } })),
    ).toContain("Nothing was replaced");
  });
});

describe("set_page_settings", () => {
  it("sets the canvas background and then resets it with null", () => {
    const page = samplePage();
    const set = expectOk(run("set_page_settings", { backgroundColor: "#f8f9fa" }, page));
    const withColor = apply(page, set.ops);
    expect(withColor.settings).toEqual({ canvas: { backgroundColor: "#f8f9fa" } });
    const reset = expectOk(run("set_page_settings", { backgroundColor: null }, withColor));
    expect(apply(withColor, reset.ops).settings).toBeUndefined();
  });

  it("requires backgroundColor", () => {
    expect(expectError(run("set_page_settings", {}))).toContain("give backgroundColor");
  });
});

describe("select_nodes", () => {
  it("selects existing nodes and reports missing ones", () => {
    const outcome = expectOk(run("select_nodes", { nodeIds: [TITLE_ID, "ghost"] }));
    expect(outcome.ops).toEqual([]);
    expect(outcome.selectNodeIds).toEqual([TITLE_ID]);
    expect(outcome.result).toEqual({ selected: [TITLE_ID], missing: ["ghost"] });
  });
});

describe("get_component_docs and search_icons", () => {
  it("returns docs for known components and names the unknown ones", () => {
    const outcome = expectOk(run("get_component_docs", { components: ["Button", "Sparkle"] }));
    const result = outcome.result as {
      components: Array<{ type: string; props: Array<{ name: string; slot: boolean }> }>;
      unknownTypes: string[];
    };
    expect(result.components[0]?.type).toBe("Button");
    expect(result.components[0]?.props.find((prop) => prop.name === "leftSection")?.slot).toBe(
      true,
    );
    expect(result.unknownTypes).toEqual(["Sparkle"]);
  });

  it("ranks icon names: exact, then prefix, then substring", () => {
    const star = expectOk(run("search_icons", { query: "star" }));
    expect((star.result as { icons: string[] }).icons).toEqual(["IconStar", "IconStarFilled"]);
    const cart = expectOk(run("search_icons", { query: "cart" }));
    expect((cart.result as { icons: string[] }).icons).toEqual(["IconShoppingCart"]);
    const subsequence = expectOk(run("search_icons", { query: "shpgcrt" }));
    expect((subsequence.result as { icons: string[] }).icons).toEqual(["IconShoppingCart"]);
  });

  it("explains when no icon list is configured", () => {
    const catalog = fixtureCatalog({ icons: false });
    const outcome = expectOk(
      run("search_icons", { query: "star" }, samplePage(), sampleTheme(), env({ catalog })),
    );
    expect(outcome.result).toMatchObject({
      icons: [],
      note: expect.stringContaining("No icon list"),
    });
  });
});

describe("theme tools", () => {
  it("reads the theme", () => {
    const outcome = expectOk(
      run("get_theme", {}, samplePage(), sampleTheme({ primaryColor: "brand" })),
    );
    expect(outcome.result).toEqual({ theme: { primaryColor: "brand" } });
  });

  it("sets a value and removes one with unset", () => {
    const theme = sampleTheme({ primaryColor: "blue", fontFamily: "Inter" });
    const outcome = expectOk(
      run(
        "update_theme",
        { set: [{ path: ["primaryColor"], value: "teal" }], unset: [["fontFamily"]] },
        samplePage(),
        theme,
      ),
    );
    const next = applyThemeOps(theme, outcome.ops as Parameters<typeof applyThemeOps>[1]);
    expect(next.json).toEqual({ primaryColor: "teal" });
  });

  it("refuses null values and reserved path segments", () => {
    expect(
      expectError(run("update_theme", { set: [{ path: ["primaryColor"], value: null }] })),
    ).toContain("cannot be null");
    expect(
      expectError(run("update_theme", { set: [{ path: ["__proto__", "x"], value: 1 }] })),
    ).toContain("reserved path segment");
  });

  it("refuses a change that makes a valid theme invalid", () => {
    const error = expectError(
      run("update_theme", { set: [{ path: ["colors", "brand"], value: ["#000000", "#111111"] }] }),
    );
    expect(error).toContain("would make the theme invalid");
  });

  it("generates a color scale and stores it under colors", () => {
    const theme = sampleTheme({});
    const outcome = expectOk(
      run("generate_color_scale", { name: "brand", baseColor: "#3B5BDB" }, samplePage(), theme),
    );
    const scale = (outcome.result as { scale: string[] }).scale;
    expect(scale).toHaveLength(10);
    expect(scale[6]).toBe("#3b5bdb");
    const next = applyThemeOps(theme, outcome.ops as Parameters<typeof applyThemeOps>[1]);
    expect((next.json["colors"] as Record<string, string[]>)["brand"]).toEqual(scale);
  });

  it("rejects a color that is not hex, and a name that is not a plain word", () => {
    expect(
      expectError(run("generate_color_scale", { name: "brand", baseColor: "blue" })),
    ).toContain("hex color");
    expect(
      expectError(run("generate_color_scale", { name: "9 lives", baseColor: "#123456" })),
    ).toContain("name:");
  });

  it("lists fonts by query", () => {
    const outcome = expectOk(run("list_fonts", { query: "rob" }));
    expect((outcome.result as { fonts: string[] }).fonts).toEqual(["Roboto", "Roboto Slab"]);
  });
});

describe("purity", () => {
  it("never mutates the inputs", () => {
    const page = deepFreeze(samplePage());
    const theme = deepFreeze(sampleTheme({ primaryColor: "blue" }));
    expect(() =>
      run(
        "insert_nodes",
        { parentId: ROOT_ID, nodes: [{ type: "Text", props: { children: "x" } }] },
        page,
        theme,
      ),
    ).not.toThrow();
    expect(() => run("remove_nodes", { nodeIds: [GROUP_ID] }, page, theme)).not.toThrow();
    expect(() =>
      run("update_theme", { set: [{ path: ["primaryColor"], value: "red" }] }, page, theme),
    ).not.toThrow();
    expect(() => run("update_node", { nodeId: TITLE_ID, text: "new" }, page, theme)).not.toThrow();
  });

  it("is deterministic for the same inputs and ids", () => {
    const first = expectOk(
      run("insert_nodes", { parentId: null, nodes: [{ type: "Title", props: { children: "A" } }] }),
    );
    const second = expectOk(
      run("insert_nodes", { parentId: null, nodes: [{ type: "Title", props: { children: "A" } }] }),
    );
    expect(first.ops).toEqual(second.ops);
  });

  it("inserts into the empty group at index 0", () => {
    const outcome = expectOk(
      run("insert_nodes", { parentId: GROUP_ID, nodes: [{ type: "Text" }] }),
    );
    expect(outcome.ops[0]).toMatchObject({ parentId: GROUP_ID, index: 0 });
  });
});
