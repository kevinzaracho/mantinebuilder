import { describe, expect, it } from "vite-plus/test";
import { buildEditorCatalog } from "../catalog/editor-catalog";
import { reduceGhostPreview, type GhostAction, type GhostPreview } from "./ghost-preview";

const catalog = buildEditorCatalog();
const options = { catalog };

function partial(toolId: string, name: string, partialJson: string): GhostAction {
  return { type: "tool_partial", toolId, name, partialJson };
}

/** Runs a sequence of actions and returns every state along the way (null is a state too). */
function run(actions: GhostAction[]): (GhostPreview | null)[] {
  const states: (GhostPreview | null)[] = [];
  let state: GhostPreview | null = null;
  for (const action of actions) {
    state = reduceGhostPreview(state, action, options);
    states.push(state);
  }
  return states;
}

describe("reduceGhostPreview: insert_nodes", () => {
  it("shows nothing until the container is known", () => {
    const [afterStart] = run([partial("t1", "insert_nodes", '{"nodes":[{"type":"Ti')]);
    expect(afterStart).toBeNull();
  });

  it("previews the complete nodes at the container and index, compiled with ids", () => {
    const json =
      '{"parentId":null,"index":0,"nodes":[{"type":"Title","props":{"children":"Hi"}},{"type":"Text","props":{"children":"Bo';
    const [state] = run([partial("t1", "insert_nodes", json)]);
    expect(state?.toolId).toBe("t1");
    expect(state?.ghost).toMatchObject({
      parentId: null,
      index: 0,
      replacesId: null,
      nodes: [{ id: "ghost-1", type: "Title", props: { children: "Hi" } }],
    });
  });

  it("keeps the ids of the nodes already shown as more of the input streams", () => {
    const first = '{"parentId":"hero","nodes":[{"type":"Title","props":{"children":"Hi"}}';
    const second = `${first},{"type":"Text","props":{"children":"More"}}]}`;
    const [a, b] = run([
      partial("t1", "insert_nodes", first),
      partial("t1", "insert_nodes", second),
    ]);
    expect(a?.ghost.nodes[0]?.id).toBe("ghost-1");
    expect(b?.ghost.nodes.map((node) => node.id)).toEqual(["ghost-1", "ghost-2"]);
    expect(b?.ghost.parentId).toBe("hero");
  });

  it("returns the same preview while the input grows inside a node", () => {
    const base = '{"parentId":null,"nodes":[{"type":"Title","props":{"children":"Hi"}},{"type":"Te';
    const [a, b] = run([
      partial("t1", "insert_nodes", base),
      partial("t1", "insert_nodes", `${base}xt`),
    ]);
    expect(b).toBe(a);
  });

  it("leaves a node out when it does not validate, and keeps the others", () => {
    const json =
      '{"parentId":null,"nodes":[{"type":"NoSuchComponent"},{"type":"Title","props":{"children":"Ok"}}]}';
    const [state] = run([partial("t1", "insert_nodes", json)]);
    expect(state?.ghost.nodes.map((node) => node.type)).toEqual(["Title"]);
  });

  it("shows nothing when no node is complete yet", () => {
    const [state] = run([partial("t1", "insert_nodes", '{"parentId":null,"nodes":[{"type":"Ti')]);
    expect(state).toBeNull();
  });

  it("reads the root spelling of the container as the page root", () => {
    const [state] = run([
      partial("t1", "insert_nodes", '{"parentId":"root","nodes":[{"type":"Title"}]}'),
    ]);
    expect(state?.ghost.parentId).toBeNull();
  });
});

describe("reduceGhostPreview: replace_node", () => {
  it("previews the replacement and names the node it replaces", () => {
    const json = '{"nodeId":"old-1","node":{"type":"Title","props":{"children":"New"}}}';
    const [state] = run([partial("t2", "replace_node", json)]);
    expect(state?.ghost).toEqual({
      parentId: null,
      index: null,
      replacesId: "old-1",
      nodes: [{ id: "ghost-1", type: "Title", props: { children: "New" } }],
    });
  });

  it("waits for the target id and the complete node", () => {
    const [a, b] = run([
      partial("t2", "replace_node", '{"node":{"type":"Title"}}'),
      partial("t2", "replace_node", '{"nodeId":"old-1","node":{"type":"Ti'),
    ]);
    expect(a).toBeNull();
    expect(b).toBeNull();
  });
});

describe("reduceGhostPreview: lifecycle", () => {
  it("ignores tools that do not change the page's layout", () => {
    const [state] = run([partial("t3", "update_node", '{"nodeId":"x","props":{"color":"red"}}')]);
    expect(state).toBeNull();
  });

  it("ends the preview when its own tool is done, and keeps another tool's", () => {
    const json = '{"parentId":null,"nodes":[{"type":"Title"}]}';
    const [, done] = run([
      partial("t1", "insert_nodes", json),
      { type: "tool_done", toolId: "t1" },
    ]);
    expect(done).toBeNull();

    const kept = run([
      partial("t1", "insert_nodes", json),
      { type: "tool_done", toolId: "other" },
    ])[1];
    expect(kept?.toolId).toBe("t1");
  });

  it("clears the preview on demand", () => {
    const [, cleared] = run([
      partial("t1", "insert_nodes", '{"parentId":null,"nodes":[{"type":"Title"}]}'),
      { type: "clear" },
    ]);
    expect(cleared).toBeNull();
  });

  it("replaces the preview when a new tool starts streaming", () => {
    const [, next] = run([
      partial("t1", "insert_nodes", '{"parentId":null,"nodes":[{"type":"Title"}]}'),
      partial("t2", "insert_nodes", '{"parentId":"hero","nodes":[{"type":"Text"}]}'),
    ]);
    expect(next?.toolId).toBe("t2");
    expect(next?.ghost.parentId).toBe("hero");
  });
});
