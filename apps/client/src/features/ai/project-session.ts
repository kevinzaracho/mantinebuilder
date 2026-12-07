/**
 * "Create with AI" from the start page: one prompt becomes a project, its theme and 1 to 3 pages.
 * The project is created first, because the proxy needs the project id for every request. Then
 * come one theme run, one short planning run (the pages the request implies) and one run per page.
 * Everything is drafted headlessly (no editor is open) and saved through the endpoints the editors
 * use. Progress is reported as events, so the start modal can show each step.
 */

import { apiPost, apiPut } from "@lib/api/api-client";
import type { CreatePageResponse, CreateProjectResponse, CreateThemeResponse } from "@shared/types";
import { aiBaseUrl } from "./ai-config";
import { createAiClient } from "./ai-sdk";
import { buildEditorCatalog } from "./catalog/editor-catalog";
import { currentLocale, generateThemeDraft, planProjectPages } from "./ai-session";
import { createDraftEnvironment } from "./run/environment";
import { describeFailure, type FailureText } from "./run/failure-message";
import { runEditorAgent } from "./run/run-editor-agent";
import { buildUserMessage, type AiImage } from "./run/user-message";

export type ProjectStage = "project" | "theme" | "plan" | "pages" | "saved";

export type ProjectProgress =
  | { kind: "stage"; stage: ProjectStage }
  | { kind: "plan"; names: string[] }
  | { kind: "page"; index: number; status: "running" | "done" }
  | { kind: "step"; text: { key: string; values: Record<string, string | number> } };

export interface ProjectWithAiResult {
  projectId: string;
  /** The pages that were built, home page first. */
  pageIds: string[];
}

/**
 * A step failed or was stopped. `projectId` is set once the project exists, and `pageIds` holds
 * the pages already built, so the user can open what was made.
 */
export class ProjectWithAiError extends Error {
  constructor(
    readonly failure: FailureText,
    readonly projectId: string | null,
    readonly pageIds: string[] = [],
  ) {
    super(failure.key);
  }
}

const DEFAULT_CANVAS_BACKGROUND = "var(--mantine-color-body)";
const STOPPED: FailureText = { key: "notice.stopped", values: {} };

export function projectNameFrom(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, " ").trim();
  if (cleaned.length === 0) return "New project";
  return cleaned.length > 60 ? `${cleaned.slice(0, 59)}…` : cleaned;
}

export async function createProjectWithAi(options: {
  prompt: string;
  images: AiImage[];
  onProgress: (event: ProjectProgress) => void;
  signal?: AbortSignal | undefined;
}): Promise<ProjectWithAiResult> {
  const { prompt, images, onProgress, signal } = options;
  const locale = currentLocale();
  const pageIds: string[] = [];

  onProgress({ kind: "stage", stage: "project" });
  const project = await apiPost<CreateProjectResponse>("/projects/new", {
    name: projectNameFrom(prompt),
  });
  const failed = (failure: FailureText) => new ProjectWithAiError(failure, project.id, pageIds);
  const stopped = () => new ProjectWithAiError(STOPPED, project.id, pageIds);

  onProgress({ kind: "stage", stage: "theme" });
  const theme = await apiPost<CreateThemeResponse>("/projects/themes/new", {
    projectId: project.id,
    name: "AI theme",
    setAsCurrentTheme: true,
    json: {},
  });
  const themeRun = await generateThemeDraft({
    projectId: project.id,
    feature: "start.project",
    themeJson: {},
    text: prompt,
    images,
    signal,
    onStep: (step) => onProgress({ kind: "step", text: step.text }),
  });
  if (themeRun.failure) throw failed(themeRun.failure);
  await apiPut("/projects/themes/edit", { themeId: theme.id, json: themeRun.json });
  if (signal?.aborted) throw stopped();

  onProgress({ kind: "stage", stage: "plan" });
  const plan = await planProjectPages({ projectId: project.id, text: prompt, images, signal });
  if (signal?.aborted) throw stopped();
  onProgress({ kind: "plan", names: plan.map((page) => page.name) });

  onProgress({ kind: "stage", stage: "pages" });
  for (const [index, planned] of plan.entries()) {
    onProgress({ kind: "page", index, status: "running" });
    const page = await apiPost<CreatePageResponse>("/pages/new", {
      projectId: project.id,
      name: planned.name,
      nodesJson: [],
    });
    const handle = createAiClient({
      baseUrl: aiBaseUrl(),
      projectId: project.id,
      feature: "start.project",
    });
    const catalog = buildEditorCatalog();
    const env = createDraftEnvironment({
      catalog,
      initial: { page: { nodes: [] }, theme: { json: themeRun.json } },
    });
    const result = await runEditorAgent({
      client: handle.client,
      mode: "page",
      catalog,
      env,
      locale,
      history: [],
      userMessage: buildUserMessage({
        text: pageRequest(prompt, planned, plan.length),
        // The screenshot or logo the user attached is shown to the home page only.
        images: index === 0 ? images : [],
        pageIsEmpty: true,
      }),
      effort: "high",
      ...(signal ? { signal } : {}),
      onStep: (step) => onProgress({ kind: "step", text: step.text }),
    });
    const failure = describeFailure({
      outcome: result,
      proxy: handle.lastFailure(),
      offline: false,
    });
    if (failure) throw failed(failure);

    await apiPut("/pages/update", {
      pageId: page.id,
      nodesJson: env.state().page.nodes,
      settings: { canvas: { backgroundColor: DEFAULT_CANVAS_BACKGROUND } },
    });
    pageIds.push(page.id);
    onProgress({ kind: "page", index, status: "done" });
    if (signal?.aborted) throw stopped();
  }

  onProgress({ kind: "stage", stage: "saved" });
  return { projectId: project.id, pageIds };
}

/** What one page's run is asked to build: its place in the plan, and the whole request for context. */
function pageRequest(
  prompt: string,
  page: { name: string; brief: string },
  pageCount: number,
): string {
  const place =
    pageCount > 1
      ? `This is the "${page.name}" page of a ${pageCount}-page project.`
      : `This is the only page of the project.`;
  return `${place} Build it: ${page.brief} The whole request was: ${prompt.trim()}`;
}
