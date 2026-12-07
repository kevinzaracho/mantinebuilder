import { describe, expect, it } from "vite-plus/test";
import {
  INITIAL_PROGRESS,
  pageLineStatus,
  reduceProgress,
  stageStatus,
  type ProjectProgressState,
} from "./project-progress";

function run(events: Parameters<typeof reduceProgress>[1][]): ProjectProgressState {
  return events.reduce(reduceProgress, INITIAL_PROGRESS);
}

describe("reduceProgress", () => {
  it("records the plan with every page pending, then marks them one by one", () => {
    const state = run([
      { kind: "stage", stage: "pages" },
      { kind: "plan", names: ["Home", "Pricing"] },
      { kind: "page", index: 0, status: "running" },
      { kind: "page", index: 0, status: "done" },
      { kind: "page", index: 1, status: "running" },
    ]);
    expect(state.pageNames).toEqual(["Home", "Pricing"]);
    expect(state.pageStatus).toEqual(["done", "running"]);
  });

  it("keeps the last step text for the modal", () => {
    const state = run([
      { kind: "step", text: { key: "step.insert", values: { what: "Hero" } } },
      { kind: "step", text: { key: "step.update", values: { count: 2 } } },
    ]);
    expect(state.lastStep).toEqual({ key: "step.update", values: { count: 2 } });
  });

  it("ignores a page event for a page the plan does not have", () => {
    const state = run([
      { kind: "plan", names: ["Home"] },
      { kind: "page", index: 5, status: "done" },
    ]);
    expect(state.pageStatus).toEqual(["pending"]);
  });
});

describe("stageStatus", () => {
  it("marks earlier stages done, the running one active and the rest pending", () => {
    expect(stageStatus("project", "theme")).toBe("done");
    expect(stageStatus("theme", "theme")).toBe("active");
    expect(stageStatus("plan", "theme")).toBe("pending");
  });

  it("shows everything done once the project is saved, and nothing before a stage starts", () => {
    expect(stageStatus("plan", "saved")).toBe("done");
    expect(stageStatus("project", null)).toBe("pending");
  });
});

describe("pageLineStatus", () => {
  it("shows a page as pending until the pages stage runs it", () => {
    const state = run([
      { kind: "stage", stage: "plan" },
      { kind: "plan", names: ["Home"] },
    ]);
    expect(pageLineStatus(state, 0)).toBe("pending");
  });

  it("maps running to active and marks every page done when the project is saved", () => {
    const running = run([
      { kind: "plan", names: ["Home", "FAQ"] },
      { kind: "page", index: 0, status: "done" },
      { kind: "page", index: 1, status: "running" },
    ]);
    expect(pageLineStatus(running, 0)).toBe("done");
    expect(pageLineStatus(running, 1)).toBe("active");
    const saved = { ...running, stage: "saved" as const };
    expect(pageLineStatus(saved, 1)).toBe("done");
  });
});
