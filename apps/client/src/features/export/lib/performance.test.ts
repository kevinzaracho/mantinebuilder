/**
 * Why code generation runs on the main thread: the spec says to move it to a Web Worker only if
 * a typical page takes more than about 50 ms. Measured here on the largest page template (about
 * 290 nodes, 22 KB of code): about 2 ms on the first call and 0.5 ms afterwards, so it stays inline.
 * If this test ever fails, move generatePageCode into a worker.
 */

import { describe, expect, it } from "vite-plus/test";
import { pageTemplates } from "@features/pages/templates";
import { buildPageCode } from "./code";
import { buildProjectFiles, buildProjectZip } from "./project";

const BUDGET_MS = 50;

/** Best of a few runs: one slow run on a busy machine (parallel suites, CI) is noise, not cost. */
function fastestRun(fn: () => void, runs = 5): number {
  let best = Number.POSITIVE_INFINITY;
  for (let run = 0; run < runs; run += 1) {
    const start = performance.now();
    fn();
    best = Math.min(best, performance.now() - start);
  }
  return best;
}

function largestTemplate() {
  const templates = pageTemplates.filter((template) => template.nodes.length > 0);
  const size = (nodes: readonly { children?: unknown[] }[]): number =>
    nodes.reduce(
      (total, node) => total + 1 + size((node.children ?? []) as { children?: unknown[] }[]),
      0,
    );
  return templates.reduce((best, next) => (size(next.nodes) > size(best.nodes) ? next : best));
}

describe("code generation cost", () => {
  it("generates the largest page template well under the worker threshold", () => {
    const template = largestTemplate();

    const page = buildPageCode({ name: template.name, nodes: template.nodes, language: "tsx" });
    const elapsed = fastestRun(() =>
      buildPageCode({ name: template.name, nodes: template.nodes, language: "tsx" }),
    );

    expect(page.code.length).toBeGreaterThan(10_000);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });

  it("builds a project from every page template, and its zip, under the threshold too", () => {
    const pages = pageTemplates
      .filter((template) => template.nodes.length > 0)
      .map((template) => ({
        id: template.id,
        name: template.name,
        nodes: template.nodes,
        settings: null,
      }));

    const files = buildProjectFiles({ name: "Perf", themeName: null, theme: {}, pages, fonts: [] });
    const zip = buildProjectZip(files);
    const elapsed = fastestRun(() =>
      buildProjectZip(
        buildProjectFiles({ name: "Perf", themeName: null, theme: {}, pages, fonts: [] }),
      ),
    );

    expect(zip.size).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });
});
