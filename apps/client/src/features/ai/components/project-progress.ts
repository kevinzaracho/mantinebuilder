/**
 * The state behind the progress list of "Create with AI": which stage is running, the planned
 * pages and their status, and the last step Claude reported. Pure, so the modal and the tests use
 * the same rules.
 */

import type { ProjectProgress, ProjectStage } from "../project-session";

export type PageStatus = "pending" | "running" | "done";

export interface ProjectProgressState {
  stage: ProjectStage | null;
  pageNames: string[];
  pageStatus: PageStatus[];
  lastStep: { key: string; values: Record<string, string | number> } | null;
}

export const INITIAL_PROGRESS: ProjectProgressState = {
  stage: null,
  pageNames: [],
  pageStatus: [],
  lastStep: null,
};

export function reduceProgress(
  state: ProjectProgressState,
  event: ProjectProgress,
): ProjectProgressState {
  switch (event.kind) {
    case "stage":
      return { ...state, stage: event.stage };
    case "plan":
      return {
        ...state,
        pageNames: event.names,
        pageStatus: event.names.map((): PageStatus => "pending"),
      };
    case "page":
      return {
        ...state,
        pageStatus: state.pageStatus.map((status, index) =>
          index === event.index ? event.status : status,
        ),
      };
    case "step":
      return { ...state, lastStep: event.text };
  }
}

/** The stages in the order they run. Each one is done once a later stage has started. */
export const STAGE_ORDER: readonly ProjectStage[] = ["project", "theme", "plan", "pages", "saved"];

export type LineStatus = "pending" | "active" | "done";

/** Status of a fixed stage (project, theme, plan) given the stage now running. */
export function stageStatus(item: ProjectStage, current: ProjectStage | null): LineStatus {
  if (current === null) return "pending";
  if (current === "saved") return "done";
  const itemIndex = STAGE_ORDER.indexOf(item);
  const currentIndex = STAGE_ORDER.indexOf(current);
  if (itemIndex < currentIndex) return "done";
  if (itemIndex === currentIndex) return "active";
  return "pending";
}

/** Status of one page line. The pages run after the plan, so a page is never ahead of its stage. */
export function pageLineStatus(state: ProjectProgressState, index: number): LineStatus {
  if (state.stage === "saved") return "done";
  const status = state.pageStatus[index] ?? "pending";
  if (status === "running") return "active";
  return status;
}
