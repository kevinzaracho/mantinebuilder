/**
 * Data the export dialog reads. Everything comes from hooks and stores the editors already use:
 * the page editor store (live, unsaved edits included), the theme editor store, and the page and
 * theme queries of server projects and guest projects.
 */

import { skipToken, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { MantineThemeOverride } from "@shared/schemas";
import type { ProjectDetails } from "@shared/types";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useQueryCurrentTheme } from "@features/projects/hooks/useCurrentTheme";
import { useQueryThemeEditor } from "@features/editor/theme/hooks/useQueryThemeEditor";
import {
  useQueryLocalCurrentTheme,
  useQueryLocalPages,
  useQueryLocalProject,
  useQueryLocalTheme,
} from "@lib/storage";
import type { ExportTarget } from "../types";
import type { ExportPage } from "../lib/project";
import { exportPageQuery } from "./exportQueries";

export type SourceState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; value: T };

export interface PageListItem {
  id: string;
  name: string;
}

const NO_PAGES: readonly PageListItem[] = [];

function byName(a: PageListItem, b: PageListItem): number {
  return a.name.localeCompare(b.name);
}

/** Pages of the project, sorted by name so the export order does not depend on edit times. */
export function useExportPageList(target: ExportTarget) {
  const remote = useQueryPages({ projectId: target.isLocalProject ? "" : target.projectId });
  const local = useQueryLocalPages(target.isLocalProject ? target.projectId : null);
  const query = target.isLocalProject ? local : remote.queryPages;
  const data: readonly PageListItem[] | undefined = query.data;
  const pages = useMemo(() => (data === undefined ? NO_PAGES : [...data].sort(byName)), [data]);
  return { pages, isPending: query.isPending, isError: query.isError };
}

/** Name of the project, read from the cache the editors already fill (no extra request). */
export function useExportProjectName(target: ExportTarget): string | undefined {
  const remote = useQuery<ProjectDetails>({
    queryKey: ["project-details", target.projectId],
    queryFn: skipToken,
  });
  const local = useQueryLocalProject(target.isLocalProject ? target.projectId : null);
  return target.isLocalProject ? local.data?.name : remote.data?.name;
}

/**
 * The page to export. When it is the page open in the page editor, the editor's live state is
 * used (unsaved edits included). Otherwise the saved page is read.
 */
export function usePageSource(
  target: ExportTarget,
  pageId: string | undefined,
): SourceState<ExportPage> {
  const livePageId = usePageEditorStore((state) => state.currentPageId);
  const liveName = usePageEditorStore((state) => state.currentPageName);
  const liveNodes = usePageEditorStore((state) => state.nodesJson);
  const liveBackground = usePageEditorStore((state) => state.canvasSettings.backgroundColor);

  const isLive = pageId !== undefined && pageId === target.pageId && pageId === livePageId;
  const query = useQuery({
    ...exportPageQuery(target, pageId ?? ""),
    enabled: !isLive && pageId !== undefined,
  });

  return useMemo((): SourceState<ExportPage> => {
    if (isLive) {
      return {
        status: "ready",
        value: {
          id: pageId,
          name: liveName,
          nodes: liveNodes,
          settings: { canvas: { backgroundColor: liveBackground } },
        },
      };
    }
    if (query.isError) return { status: "error" };
    if (query.data === undefined) return { status: "loading" };
    return { status: "ready", value: query.data };
  }, [isLive, pageId, liveName, liveNodes, liveBackground, query.isError, query.data]);
}

export interface ThemeSource {
  /** Null when the project has no theme yet (the default theme is exported). */
  name: string | null;
  theme: MantineThemeOverride;
}

/**
 * The theme to export: the one open in the theme editor (live state), or else the project's
 * active theme, which is the one the page editor shows.
 */
export function useThemeSource(target: ExportTarget): SourceState<ThemeSource> {
  const liveThemeId = useThemeEditorStore((state) => state.currentThemeId);
  const liveTheme = useThemeEditorStore((state) => state.themeData);

  const editedId = target.themeId;
  const remoteEdited = useQueryThemeEditor({
    themeId: target.isLocalProject ? undefined : editedId,
  }).queryThemeEditor;
  const remoteActive = useQueryCurrentTheme({
    projectId: target.isLocalProject || editedId !== undefined ? "" : target.projectId,
  }).queryCurrentTheme;
  const localEdited = useQueryLocalTheme(
    target.isLocalProject && editedId !== undefined ? target.projectId : null,
    target.isLocalProject ? (editedId ?? null) : null,
  );
  const localActive = useQueryLocalCurrentTheme(
    target.isLocalProject && editedId === undefined ? target.projectId : null,
  );

  const isLive = editedId !== undefined && editedId === liveThemeId && liveTheme !== null;

  let query: { isError: boolean; isPending: boolean };
  let stored: ThemeSource | null = null;
  if (target.isLocalProject) {
    query = editedId === undefined ? localActive : localEdited;
    const row = editedId === undefined ? localActive.data : localEdited.data;
    if (row) stored = { name: row.name, theme: row.json };
  } else if (editedId === undefined) {
    query = remoteActive;
    const row = remoteActive.data;
    if (row) stored = { name: row.name, theme: row.json as MantineThemeOverride };
  } else {
    query = remoteEdited;
    const row = remoteEdited.data;
    if (row) stored = { name: row.name, theme: row.json ?? {} };
  }

  const storedName = stored?.name ?? null;
  const storedTheme = stored?.theme;
  const loaded = !query.isPending;

  return useMemo((): SourceState<ThemeSource> => {
    if (query.isError) return { status: "error" };
    if (isLive && liveTheme !== null) {
      return { status: "ready", value: { name: storedName, theme: liveTheme } };
    }
    if (!loaded) return { status: "loading" };
    // No stored theme means the project has none yet: export the default theme.
    return { status: "ready", value: { name: storedName, theme: storedTheme ?? {} } };
  }, [query.isError, isLive, liveTheme, loaded, storedName, storedTheme]);
}
