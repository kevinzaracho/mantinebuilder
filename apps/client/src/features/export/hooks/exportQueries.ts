/**
 * Reads pages for export with the data layer the editor already uses: the same `/pages/get`
 * endpoint for server projects and the same IndexedDB storage for guest projects. No new API.
 * Cache keys are separate from the editor's, so exporting never changes what the editor holds.
 */

import { queryOptions } from "@tanstack/react-query";
import type { PageDetailsResponse } from "@shared/types";
import type { PageNode } from "@shared/schemas";
import { migrateSavedNodesJson } from "@shared/migrations";
import { apiGet, buildQueryString } from "@lib/api/api-client";
import { localPages } from "@lib/storage";
import type { ExportTarget } from "../types";
import type { ExportPage } from "../lib/project";

type ProjectScope = Pick<ExportTarget, "projectId" | "isLocalProject">;

/** Old pages stored a single root node instead of a list. */
function toNodeList(nodes: PageNode[] | PageNode | null | undefined): PageNode[] {
  if (nodes === null || nodes === undefined) return [];
  return Array.isArray(nodes) ? nodes : [nodes];
}

export async function loadExportPage(
  scope: ProjectScope,
  pageId: string,
  signal?: AbortSignal,
): Promise<ExportPage> {
  if (scope.isLocalProject) {
    const page = await localPages.get(scope.projectId, pageId);
    if (page === null) throw new Error("Page not found");
    return {
      id: page.id,
      name: page.name,
      nodes: toNodeList(page.nodesJson),
      settings: page.settings ?? null,
    };
  }

  const page = await apiGet<PageDetailsResponse>(
    `/pages/get${buildQueryString({ pageId })}`,
    signal === undefined ? undefined : { signal },
  );
  return {
    id: page.id,
    name: page.name,
    nodes: toNodeList(migrateSavedNodesJson(page.nodesJson)),
    settings: page.settings ?? null,
  };
}

export function exportPageQuery(scope: ProjectScope, pageId: string) {
  return queryOptions({
    queryKey: [
      "export",
      "page",
      scope.isLocalProject ? "local" : "remote",
      scope.projectId,
      pageId,
    ] as const,
    queryFn: ({ signal }) => loadExportPage(scope, pageId, signal),
    // Reuse a page read a moment ago (page tab, then project tab), but never serve stale edits.
    staleTime: 5_000,
  });
}
