/**
 * Data for a project's live thumbnail: the home page's nodes and the project's current theme. Remote
 * projects read the home page; local ones read their most recently edited page. Everything goes
 * through the same React Query caches the editors use, so a thumbnail never refetches a page that
 * is already open.
 */

import { useQuery } from "@tanstack/react-query";
import { apiGet, buildQueryString } from "@lib/api/api-client";
import { useQueryPageDetails } from "@features/pages/api/queryPageDetails";
import { useQueryPages } from "@features/pages/api/queryPages";
import { useQueryCurrentTheme } from "@features/projects/hooks/useCurrentTheme";
import { useQueryLocalCurrentTheme, useQueryLocalPage, useQueryLocalPages } from "@lib/storage";
import type { PageNode } from "@shared/schemas";
import type { ProjectDetails } from "@shared/types";

export interface ThumbnailSource {
  nodes: PageNode[];
  themeJson: Record<string, unknown> | null;
  canvasBackground: string;
}

/** "Loading" while queries run, "empty" when there is no page to show, otherwise "ready". */
export type ThumbnailStatus =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "ready"; source: ThumbnailSource };

export function normalizePageNodes(raw: PageNode[] | PageNode | null | undefined): PageNode[] {
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

/**
 * The most recently updated page, or undefined when there are none. Projects created before home
 * pages existed have no home page, so their latest page stands in for it.
 */
export function latestPage<T extends { updatedAt: string }>(
  pages: readonly T[] | undefined,
): T | undefined {
  let latest: T | undefined;
  for (const page of pages ?? []) {
    if (!latest || Date.parse(page.updatedAt) > Date.parse(latest.updatedAt)) latest = page;
  }
  return latest;
}

/** The editor's canvas uses "body" for the page background; the canvas needs a CSS color. */
export function resolveCanvasBackground(value: string | null | undefined): string {
  if (!value || value === "body") return "var(--mantine-color-body)";
  return value;
}

export function useRemoteThumbnailSource(projectId: string): ThumbnailStatus {
  const details = useQuery({
    queryKey: ["project-details", projectId],
    queryFn: ({ signal }) =>
      apiGet<ProjectDetails>("/projects/details" + buildQueryString({ projectId }), { signal }),
  });
  const homePageId = details.data?.homePageId ?? null;
  const needsLatestPage = details.isSuccess && !homePageId;
  const { queryPages } = useQueryPages({ projectId: needsLatestPage ? projectId : "" });
  const pageId = homePageId ?? latestPage(queryPages.data)?.id ?? null;
  const { queryPageDetails } = useQueryPageDetails({ pageId });
  const { queryCurrentTheme } = useQueryCurrentTheme({ projectId });

  if (details.isPending || queryCurrentTheme.isPending) return { status: "loading" };
  if (needsLatestPage && queryPages.isPending) return { status: "loading" };
  if (!pageId) return { status: "empty" };
  if (queryPageDetails.isPending) return { status: "loading" };

  const nodes = normalizePageNodes(queryPageDetails.data?.nodesJson);
  if (nodes.length === 0) return { status: "empty" };

  return {
    status: "ready",
    source: {
      nodes,
      themeJson: queryCurrentTheme.data?.json ?? null,
      canvasBackground: resolveCanvasBackground(
        queryPageDetails.data?.settings?.canvas?.backgroundColor,
      ),
    },
  };
}

export function useLocalThumbnailSource(projectId: string): ThumbnailStatus {
  const pages = useQueryLocalPages(projectId);
  const pageId = latestPage(pages.data)?.id ?? null;
  const page = useQueryLocalPage(projectId, pageId);
  const theme = useQueryLocalCurrentTheme(projectId);

  if (pages.isPending || (pageId !== null && page.isPending) || theme.isPending) {
    return { status: "loading" };
  }
  if (!pageId) return { status: "empty" };

  const nodes = normalizePageNodes(page.data?.nodesJson);
  if (nodes.length === 0) return { status: "empty" };

  return {
    status: "ready",
    source: {
      nodes,
      themeJson: (theme.data?.json as Record<string, unknown> | undefined) ?? null,
      canvasBackground: resolveCanvasBackground(page.data?.settings?.canvas?.backgroundColor),
    },
  };
}
