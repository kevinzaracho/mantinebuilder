/**
 * The AI flows the UI calls: a request in the page panel (streamed into the conversation), undo of
 * one step, stop, and the headless drafts used by the theme drawer and new-project runs. Plain
 * functions, so React components and tests call the same code.
 */

import {
  buildPlanPrompt,
  fallbackPagePlan,
  PLAN_PAGES_TOOL,
  parsePagePlan,
  runAgent,
  type Catalog,
  type AgentEvent,
  type AgentLocale,
  type PlannedPage,
  type RunAgentResult,
} from "@mantinebuilder/ai";
import { queryClient } from "@providers/query/client";
import { apiGet, buildQueryString } from "@lib/api/api-client";
import { getCurrentLanguage } from "@lib/i18n";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useCollabStore } from "@features/collab/collab-store";
import type { CurrentThemeResponse } from "@shared/types";
import { aiBaseUrl } from "./ai-config";
import { createAiClient, type AiFeature, type AiProxyFailure } from "./ai-sdk";
import { buildEditorCatalog } from "./catalog/editor-catalog";
import { loadFontIds } from "./catalog/fonts";
import { useAiConversationStore } from "./store/ai-conversation-store";
import { useAiGhostStore } from "./store/ai-ghost-store";
import { readStoredConversation, startConversationPersistence } from "./store/conversation-storage";
import { createPageEditorEnvironment, restorePageSnapshot } from "./run/editor-environments";
import { createDraftEnvironment } from "./run/environment";
import { describeFailure } from "./run/failure-message";
import { AI_MODEL_HINT, runEditorAgent, type AiStep } from "./run/run-editor-agent";
import { buildUserMessage, type AiImage } from "./run/user-message";

const controllers = new Map<string, AbortController>();

export const AI_USAGE_QUERY_KEY = ["ai", "usage"] as const;

export function currentLocale(): AgentLocale {
  return getCurrentLanguage() === "es" ? "es" : "en";
}

function newId(): string {
  return crypto.randomUUID();
}

/** The project's current theme JSON. Empty when the project has none yet or it cannot be read. */
export async function loadThemeJson(projectId: string): Promise<Record<string, unknown>> {
  try {
    const current = await queryClient.fetchQuery({
      queryKey: ["projects/themes/current", projectId],
      queryFn: () =>
        apiGet<CurrentThemeResponse>(`/projects/themes/current${buildQueryString({ projectId })}`),
      staleTime: 30_000,
    });
    return current.json ?? {};
  } catch {
    return {};
  }
}

let fontlessCatalog: Catalog | null = null;

/** The catalog without fonts: page runs never choose a font. */
function pageCatalog(): Catalog {
  fontlessCatalog ??= buildEditorCatalog();
  return fontlessCatalog;
}

export interface PageRequest {
  projectId: string;
  pageId: string;
  text: string;
  images: AiImage[];
}

/**
 * Sends one request from the page panel. The changes stream into the page as Claude makes them,
 * the whole run is one undo step, and the conversation keeps its history for the next request.
 */
export async function sendPageRequest(request: PageRequest): Promise<void> {
  const key = request.pageId;
  await loadPageConversation(key);
  const store = useAiConversationStore.getState();
  if (store.conversations[key]?.running) return;

  const page = usePageEditorStore.getState();
  const selectedId = page.selectedNodeId;
  const selectedNode = selectedId ? page.getNodeById(selectedId) : null;
  const pageIsEmpty = page.nodesJson.length === 0;

  store.beginRun(key, {
    kind: "user",
    id: newId(),
    text: request.text,
    imageCount: request.images.length,
  });
  const controller = new AbortController();
  controllers.set(key, controller);

  const handle = createAiClient({
    baseUrl: aiBaseUrl(),
    projectId: request.projectId,
    feature: "editor.page",
  });
  const themeJson = await loadThemeJson(request.projectId);
  const catalog = pageCatalog();
  const env = createPageEditorEnvironment({ catalog, themeJson });
  const history = useAiConversationStore.getState().conversations[key]?.history ?? [];
  const userMessage = buildUserMessage({
    text: request.text,
    images: request.images,
    selected: selectedNode ? { id: selectedNode.id, type: selectedNode.type } : null,
    pageIsEmpty,
  });

  // Peers see "+ Claude" on this person while the run lasts (presence activity "generating").
  useCollabStore.getState().setGenerating(true);
  try {
    const result = await runEditorAgent({
      client: handle.client,
      mode: "page",
      catalog,
      env,
      locale: currentLocale(),
      history,
      userMessage,
      effort: pageIsEmpty ? "high" : "medium",
      signal: controller.signal,
      onEvent: (event) => handleStreamEvent(key, event),
      onStep: (step) => pushStep(key, step),
    });
    finishRun(key, result, handle.lastFailure());
  } catch {
    // runAgent reports failures in its result; this only guards against a bug in the wiring.
    store.endRun(key, null);
    store.pushEntry(key, {
      kind: "error",
      id: newId(),
      key: "error.generic",
      values: {},
    });
  } finally {
    controllers.delete(key);
    // Whatever ended the run (a result, a refusal, a stop, a bug), no preview outlives it.
    useAiGhostStore.getState().dispatch(key, { type: "clear" }, { catalog });
    useCollabStore.getState().setGenerating(false);
  }
}

/**
 * Loads the page's saved conversation, once per session. The panel calls it when it opens, and a
 * request waits for it, so the next request always continues the saved history.
 */
export async function loadPageConversation(pageId: string): Promise<void> {
  startConversationPersistence();
  if (useAiConversationStore.getState().hydrated[pageId]) return;
  const saved = await readStoredConversation(pageId);
  useAiConversationStore.getState().markHydrated(pageId, saved);
}

/** Clears the page's conversation (memory and storage). Not while a request is running. */
export function clearPageConversation(pageId: string): boolean {
  const store = useAiConversationStore.getState();
  if (store.conversations[pageId]?.running) return false;
  store.clear(pageId);
  return true;
}

function handleStreamEvent(key: string, event: AgentEvent): void {
  if (event.type === "text") {
    useAiConversationStore.getState().appendText(key, event.delta);
  } else if (event.type === "thinking") {
    useAiConversationStore.getState().appendThinking(key, event.delta);
  } else if (event.type === "tool_partial") {
    // The canvas previews the nodes as the input streams; the page is not touched until the tool runs.
    useAiGhostStore.getState().dispatch(
      key,
      {
        type: "tool_partial",
        toolId: event.id,
        name: event.name,
        partialJson: event.partialJson,
      },
      { catalog: pageCatalog() },
    );
  } else if (event.type === "tool_done") {
    useAiGhostStore
      .getState()
      .dispatch(key, { type: "tool_done", toolId: event.id }, { catalog: pageCatalog() });
  }
}

function pushStep(key: string, step: AiStep): void {
  useAiConversationStore.getState().pushEntry(key, {
    kind: "step",
    id: step.id,
    text: step.text,
    undo: step.undo,
    after: step.after,
    undone: false,
  });
}

function finishRun(key: string, result: RunAgentResult, proxyFailure: AiProxyFailure | null): void {
  const store = useAiConversationStore.getState();
  store.endRun(key, result.messages);
  if (result.stopReason === "aborted") {
    store.pushEntry(key, { kind: "notice", id: newId(), key: "notice.stopped" });
  } else {
    const failure = describeFailure({
      outcome: result,
      proxy: proxyFailure,
      offline: typeof navigator !== "undefined" && navigator.onLine === false,
    });
    if (failure) {
      store.pushEntry(key, {
        kind: "error",
        id: newId(),
        key: failure.key,
        values: failure.values,
      });
    }
  }
  void queryClient.invalidateQueries({ queryKey: AI_USAGE_QUERY_KEY });
}

export function stopRequest(key: string): void {
  controllers.get(key)?.abort();
}

/**
 * Undoes one AI step: the document goes back to the state before it. Only the latest step that is
 * not undone can be undone, and only while the document is still as the step left it.
 */
export function undoPageStep(key: string, stepId: string): boolean {
  const store = useAiConversationStore.getState();
  const conversation = store.conversations[key];
  if (!conversation || conversation.running) return false;
  const open = conversation.entries.filter((entry) => entry.kind === "step" && !entry.undone);
  const latest = open[open.length - 1];
  if (!latest || latest.kind !== "step" || latest.id !== stepId) return false;
  const env = createPageEditorEnvironment({ catalog: pageCatalog(), themeJson: {} });
  if (env.changedSince(latest.after)) return false;
  restorePageSnapshot(latest.undo);
  store.markStepUndone(key, stepId);
  store.appendHistory(key, {
    role: "user",
    content: `(The user undid your last change: ${latest.text.key} ${JSON.stringify(latest.text.values)}. The page is back to how it was before it.)`,
  });
  return true;
}

/** Whether the step can be undone now (same rule as undoPageStep, without changing anything). */
export function canUndoPageStep(key: string, stepId: string): boolean {
  const conversation = useAiConversationStore.getState().conversations[key];
  if (!conversation || conversation.running) return false;
  const open = conversation.entries.filter((entry) => entry.kind === "step" && !entry.undone);
  const latest = open[open.length - 1];
  if (!latest || latest.kind !== "step" || latest.id !== stepId) return false;
  const env = createPageEditorEnvironment({ catalog: pageCatalog(), themeJson: {} });
  return !env.changedSince(latest.after);
}

export interface PlanRequest {
  projectId: string;
  text: string;
  images: AiImage[];
  signal?: AbortSignal | undefined;
}

/**
 * The pages of a new project: the home page first, then up to two more the request implies. One
 * short run, no editor. When the model does not plan, the project gets the home page alone, so a
 * flaky plan never blocks the project.
 */
export async function planProjectPages(request: PlanRequest): Promise<PlannedPage[]> {
  const locale = currentLocale();
  const handle = createAiClient({
    baseUrl: aiBaseUrl(),
    projectId: request.projectId,
    feature: "start.project",
  });
  const captured: { pages: PlannedPage[] | null } = { pages: null };
  try {
    await runAgent({
      client: handle.client,
      model: AI_MODEL_HINT,
      system: buildPlanPrompt(locale),
      tools: [PLAN_PAGES_TOOL],
      messages: [
        buildUserMessage({
          text: `Plan the pages for this request: ${request.text.trim()}`,
          images: request.images,
        }),
      ],
      effort: "low",
      maxTokens: 2_000,
      maxTurns: 2,
      thinkingDisplay: "omitted",
      ...(request.signal ? { signal: request.signal } : {}),
      executeTool: (call) => {
        const parsed = parsePagePlan(call.input, locale);
        if (!parsed.ok) {
          return { content: JSON.stringify({ error: parsed.message }), isError: true };
        }
        captured.pages = parsed.pages;
        return {
          content: JSON.stringify({ ok: true, pages: parsed.pages.length }),
          isError: false,
        };
      },
    });
  } finally {
    void queryClient.invalidateQueries({ queryKey: AI_USAGE_QUERY_KEY });
  }
  return captured.pages ?? fallbackPagePlan(request.text, locale);
}

export interface DraftRun {
  /** The changed document, after the run. */
  json: Record<string, unknown>;
  /** Steps as readable text, for a progress list. */
  steps: { id: string; text: { key: string; values: Record<string, string | number> } }[];
  result: RunAgentResult;
  failure: ReturnType<typeof describeFailure>;
}

/**
 * A theme from a description, a brand color and optional images. The run works on a draft: the
 * caller previews it, then commits it with `commitThemeDraft` (one undo step).
 */
export async function generateThemeDraft(options: {
  projectId: string;
  feature: AiFeature;
  themeJson: Record<string, unknown>;
  text: string;
  images: AiImage[];
  brandColor?: string | undefined;
  signal?: AbortSignal | undefined;
  onStep?:
    | ((step: {
        id: string;
        text: { key: string; values: Record<string, string | number> };
      }) => void)
    | undefined;
}): Promise<DraftRun> {
  const handle = createAiClient({
    baseUrl: aiBaseUrl(),
    projectId: options.projectId,
    feature: options.feature,
  });
  const fontIds = await loadFontIds(queryClient);
  const catalog = buildEditorCatalog(fontIds);
  const env = createDraftEnvironment({
    catalog,
    initial: { page: { nodes: [] }, theme: { json: options.themeJson } },
  });
  const brand = options.brandColor
    ? ` The brand color is ${options.brandColor}: build the primary palette around it with generate_color_scale.`
    : "";
  const userMessage = buildUserMessage({
    text: `Design the project theme for this request: ${options.text.trim()}.${brand}`,
    images: options.images,
  });
  const steps: DraftRun["steps"] = [];
  const result = await runEditorAgent({
    client: handle.client,
    mode: "theme",
    catalog,
    env,
    locale: currentLocale(),
    history: [],
    userMessage,
    effort: "high",
    ...(options.signal ? { signal: options.signal } : {}),
    onStep: (step) => {
      steps.push({ id: step.id, text: step.text });
      options.onStep?.({ id: step.id, text: step.text });
    },
  });
  void queryClient.invalidateQueries({ queryKey: AI_USAGE_QUERY_KEY });
  return {
    json: env.state().theme.json,
    steps,
    result,
    failure: describeFailure({
      outcome: result,
      proxy: handle.lastFailure(),
      offline: typeof navigator !== "undefined" && navigator.onLine === false,
    }),
  };
}
