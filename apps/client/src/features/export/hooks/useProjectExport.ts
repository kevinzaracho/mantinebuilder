import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import type { ExportTarget } from "../types";
import { collectNodeFontIds, collectThemeFontIds, loadProjectFonts } from "../lib/fonts";
import { buildProjectFiles, type ExportPage, type ProjectSnapshot } from "../lib/project";
import { exportPageQuery } from "./exportQueries";
import {
  useExportPageList,
  useExportProjectName,
  useThemeSource,
  type PageListItem,
  type ThemeSource,
} from "./useExportSources";

/** Pages read at the same time. A project can have many pages: do not flood the API. */
const PAGE_CONCURRENCY = 6;

/** Name used when the project name is not known (not in the cache yet). */
export const FALLBACK_PROJECT_NAME = "Mantine Builder app";

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** The page open in the page editor, with its unsaved edits, or undefined outside the editor. */
function readLivePage(target: ExportTarget): ExportPage | undefined {
  if (target.pageId === undefined) return undefined;
  const state = usePageEditorStore.getState();
  if (state.currentPageId !== target.pageId) return undefined;
  return {
    id: target.pageId,
    name: state.currentPageName,
    nodes: state.nodesJson,
    settings: { canvas: { backgroundColor: state.canvasSettings.backgroundColor } },
  };
}

export interface CollectProjectInput {
  target: ExportTarget;
  queryClient: QueryClient;
  pages: readonly PageListItem[];
  theme: ThemeSource;
  projectName: string;
  /** Replaces the saved copy of the page open in the editor. */
  livePage?: ExportPage | undefined;
}

/** Reads every page and font of the project. Throws if any page cannot be read. */
export async function collectProject(input: CollectProjectInput): Promise<ProjectSnapshot> {
  const { target, queryClient, livePage } = input;
  const pages = await mapWithConcurrency(input.pages, PAGE_CONCURRENCY, (summary) =>
    livePage !== undefined && summary.id === livePage.id
      ? Promise.resolve(livePage)
      : queryClient.fetchQuery(exportPageQuery(target, summary.id)),
  );

  const fontIds = new Set<string>(collectThemeFontIds(input.theme.theme));
  for (const page of pages) collectNodeFontIds(page.nodes, fontIds);

  return {
    name: input.projectName,
    themeName: input.theme.name,
    theme: input.theme.theme,
    pages,
    fonts: await loadProjectFonts(fontIds),
  };
}

export type ProjectExportState =
  | { status: "idle" | "loading" | "error" }
  | { status: "ready"; snapshot: ProjectSnapshot; files: Record<string, string> };

interface CollectedProject {
  /** The inputs this result was built from. A result for older inputs is ignored. */
  source: object;
  state: ProjectExportState;
}

/**
 * Collects the project and builds its files. Starts when `enabled` turns true (the Project tab
 * is opened) so the page and theme tabs never pay for it.
 */
export function useProjectExport(target: ExportTarget, enabled: boolean): ProjectExportState {
  const queryClient = useQueryClient();
  const pageList = useExportPageList(target);
  const theme = useThemeSource(target);
  const projectName = useExportProjectName(target) ?? FALLBACK_PROJECT_NAME;
  const [collected, setCollected] = useState<CollectedProject | null>(null);

  const { pages, isPending: pagesPending, isError: pagesError } = pageList;
  const themeValue = theme.status === "ready" ? theme.value : undefined;
  const source = useMemo(
    () =>
      enabled && !pagesPending && !pagesError && themeValue !== undefined
        ? { target, pages, theme: themeValue, projectName }
        : null,
    [enabled, target, pages, pagesPending, pagesError, themeValue, projectName],
  );

  useEffect(() => {
    if (source === null) return;
    let cancelled = false;
    collectProject({ ...source, queryClient, livePage: readLivePage(source.target) })
      .then((snapshot) => {
        if (cancelled) return;
        const state: ProjectExportState = {
          status: "ready",
          snapshot,
          files: buildProjectFiles(snapshot),
        };
        setCollected({ source, state });
      })
      .catch(() => {
        if (!cancelled) setCollected({ source, state: { status: "error" } });
      });
    return () => {
      cancelled = true;
    };
  }, [source, queryClient]);

  if (!enabled) return { status: "idle" };
  if (pagesError || theme.status === "error") return { status: "error" };
  if (source === null || collected?.source !== source) return { status: "loading" };
  return collected.state;
}
