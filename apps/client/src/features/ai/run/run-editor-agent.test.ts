import { describe, it, expect, vi, beforeEach } from "vite-plus/test";
import { buildCatalog, runAgent, type RunAgentOptions } from "@mantinebuilder/ai";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { createPageEditorEnvironment } from "./editor-environments";
import { createDraftEnvironment } from "./environment";
import { runEditorAgent, type AiStep } from "./run-editor-agent";

vi.mock("@mantinebuilder/ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@mantinebuilder/ai")>();
  return { ...actual, runAgent: vi.fn() };
});

const catalog = buildCatalog({
  components: {
    Title: [{ name: "children", type: "children", label: "Text" }],
    Stack: [{ name: "gap", type: "select", label: "Gap", options: [{ value: "md", label: "md" }] }],
  },
});

function heading(text: string) {
  return { type: "Title", props: { children: text } };
}

/** A fake agent loop: runs the given tool calls in order, as runAgent would. */
function scriptedAgent(calls: { name: string; input: unknown }[]) {
  vi.mocked(runAgent).mockImplementation(async (options: RunAgentOptions) => {
    let index = 0;
    for (const call of calls) {
      index += 1;
      await options.executeTool({ id: `tool-${index}`, name: call.name, input: call.input });
    }
    return { messages: [], stopReason: "end_turn", turns: 1, refusalCategory: null, error: null };
  });
}

const userMessage = { role: "user" as const, content: "Build a hero" };

describe("runEditorAgent on the open page", () => {
  beforeEach(() => {
    vi.mocked(runAgent).mockReset();
    usePageEditorStore.setState({
      nodesJson: [],
      selectedNodeId: null,
      outlinedNodeId: null,
      canvasSettings: { backgroundColor: "var(--mantine-color-body)" },
      isDirty: false,
    });
    usePageEditorStore.temporal.getState().clear();
  });

  it("applies every change through the store and groups the whole run into one undo step", async () => {
    scriptedAgent([
      { name: "insert_nodes", input: { parentId: null, nodes: [heading("Hello")] } },
      { name: "insert_nodes", input: { parentId: null, nodes: [heading("World")] } },
    ]);
    const env = createPageEditorEnvironment({ catalog, themeJson: {} });
    const steps: AiStep[] = [];

    await runEditorAgent({
      client: {} as never,
      mode: "page",
      catalog,
      env,
      locale: "en",
      history: [],
      userMessage,
      effort: "medium",
      onStep: (step) => steps.push(step),
    });

    expect(usePageEditorStore.getState().nodesJson).toHaveLength(2);
    expect(usePageEditorStore.getState().isDirty).toBe(true);
    expect(steps.map((step) => step.text.key)).toEqual(["step.insert", "step.insert"]);
    expect(usePageEditorStore.temporal.getState().pastStates).toHaveLength(1);
    expect(usePageEditorStore.temporal.getState().isTracking).toBe(true);

    usePageEditorStore.temporal.getState().undo();
    expect(usePageEditorStore.getState().nodesJson).toHaveLength(0);
  });

  it("keeps the snapshot of each step so a single step can be undone", async () => {
    scriptedAgent([
      { name: "insert_nodes", input: { parentId: null, nodes: [heading("First")] } },
      { name: "insert_nodes", input: { parentId: null, nodes: [heading("Second")] } },
    ]);
    const env = createPageEditorEnvironment({ catalog, themeJson: {} });
    const steps: AiStep[] = [];
    await runEditorAgent({
      client: {} as never,
      mode: "page",
      catalog,
      env,
      locale: "en",
      history: [],
      userMessage,
      effort: "medium",
      onStep: (step) => steps.push(step),
    });

    const [first, second] = steps;
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    // The last step is still as it left the page, so it can be undone.
    expect(env.changedSince(second!.after)).toBe(false);
    // Restoring the state before the second step removes only that step...
    env.restore(second!.undo);
    expect(usePageEditorStore.getState().nodesJson).toHaveLength(1);
    // ...and the first step is now the latest change, so it can be undone in turn.
    expect(env.changedSince(first!.after)).toBe(false);
  });

  it("records no step and no undo entry for a call that fails validation", async () => {
    scriptedAgent([
      { name: "insert_nodes", input: { parentId: null, nodes: [{ type: "NoSuchComponent" }] } },
    ]);
    const env = createPageEditorEnvironment({ catalog, themeJson: {} });
    const steps: AiStep[] = [];
    await runEditorAgent({
      client: {} as never,
      mode: "page",
      catalog,
      env,
      locale: "en",
      history: [],
      userMessage,
      effort: "medium",
      onStep: (step) => steps.push(step),
    });
    expect(steps).toHaveLength(0);
    expect(usePageEditorStore.getState().nodesJson).toHaveLength(0);
    expect(usePageEditorStore.temporal.getState().pastStates).toHaveLength(0);
  });

  it("passes the page's system prompt and the mode's tools to the loop", async () => {
    scriptedAgent([]);
    const env = createPageEditorEnvironment({ catalog, themeJson: { primaryColor: "brand" } });
    await runEditorAgent({
      client: {} as never,
      mode: "page",
      catalog,
      env,
      locale: "es",
      history: [],
      userMessage,
      effort: "high",
    });
    const options = vi.mocked(runAgent).mock.calls[0]?.[0];
    expect(options?.system).toContain("primaryColor: brand");
    expect(options?.system).toContain("voseo rioplatense");
    expect(options?.tools.map((tool) => tool.name)).toContain("insert_nodes");
    expect(options?.tools.map((tool) => tool.name)).not.toContain("update_theme");
    expect(options?.messages.at(-1)).toEqual(userMessage);
    expect(options?.effort).toBe("high");
  });
});

describe("runEditorAgent on a draft", () => {
  it("builds the page in memory and leaves the editor untouched", async () => {
    scriptedAgent([{ name: "insert_nodes", input: { parentId: null, nodes: [heading("Draft")] } }]);
    const env = createDraftEnvironment({
      catalog,
      initial: { page: { nodes: [] }, theme: { json: {} } },
    });
    usePageEditorStore.setState({ nodesJson: [] });

    await runEditorAgent({
      client: {} as never,
      mode: "page",
      catalog,
      env,
      locale: "en",
      history: [],
      userMessage,
      effort: "medium",
    });

    expect(env.state().page.nodes).toHaveLength(1);
    expect(usePageEditorStore.getState().nodesJson).toHaveLength(0);
  });
});
