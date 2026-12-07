import { beforeEach, describe, expect, it } from "vite-plus/test";
import { buildEditorCatalog } from "../catalog/editor-catalog";
import { selectGhostFor, useAiGhostStore } from "./ai-ghost-store";

const options = { catalog: buildEditorCatalog() };
const insertTitle = '{"parentId":null,"nodes":[{"type":"Title","props":{"children":"Hi"}}]}';

/** Sends one streamed tool input to the store, as the run does for each delta. */
function send(pageId: string, toolId: string, partialJson: string): void {
  useAiGhostStore
    .getState()
    .dispatch(pageId, { type: "tool_partial", toolId, name: "insert_nodes", partialJson }, options);
}

beforeEach(() => {
  useAiGhostStore.setState({ pageId: null, preview: null });
});

describe("useAiGhostStore", () => {
  it("draws the preview on the page that is running, and nowhere else", () => {
    send("page-a", "t1", insertTitle);

    expect(selectGhostFor("page-a")(useAiGhostStore.getState())?.nodes[0]?.type).toBe("Title");
    expect(selectGhostFor("page-b")(useAiGhostStore.getState())).toBeNull();
    expect(selectGhostFor(null)(useAiGhostStore.getState())).toBeNull();
  });

  it("keeps the same ghost object while nothing visible changes", () => {
    send("page-a", "t1", insertTitle);
    const first = selectGhostFor("page-a")(useAiGhostStore.getState());
    send("page-a", "t1", insertTitle);
    expect(selectGhostFor("page-a")(useAiGhostStore.getState())).toBe(first);
  });

  it("clears the preview when the run's tool is done", () => {
    send("page-a", "t1", insertTitle);
    useAiGhostStore.getState().dispatch("page-a", { type: "tool_done", toolId: "t1" }, options);
    expect(selectGhostFor("page-a")(useAiGhostStore.getState())).toBeNull();
  });

  it("replaces another page's preview when a different page starts a run", () => {
    send("page-a", "t1", insertTitle);
    send("page-b", "t2", insertTitle);
    expect(useAiGhostStore.getState().pageId).toBe("page-b");
    expect(selectGhostFor("page-a")(useAiGhostStore.getState())).toBeNull();
    expect(selectGhostFor("page-b")(useAiGhostStore.getState())).not.toBeNull();
  });
});
