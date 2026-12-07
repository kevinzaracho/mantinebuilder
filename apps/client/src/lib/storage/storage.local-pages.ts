import { randomUuid } from "@mantinebuilder/shared/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { database } from "./database";
import { queryClient } from "@providers/query/client";
import type { PageNode, PageSettings } from "@shared/schemas";
import { createDefaultPageNodes } from "@shared/schemas";
import { migrateSavedNodesJson } from "@shared/migrations";
import { localProjects } from "./storage.local-projects";

/**
 * Get the database key for pages of a project
 */
function getPagesKey(projectId: string): string {
  return `guest:project:${projectId}:pages`;
}

/**
 * Get the database key for a single page
 */
function getPageKey(projectId: string, pageId: string): string {
  return `guest:project:${projectId}:page:${pageId}`;
}

/**
 * Local page stored in IndexedDB for guest mode
 */
export interface LocalPage {
  id: string;
  projectId: string;
  name: string;
  nodesJson: PageNode[];
  settings?: PageSettings | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Local page summary for list display
 */
export interface LocalPageSummary {
  id: string;
  name: string;
  updatedAt: string;
  isLocal: true;
}

/**
 * Get page IDs for a project
 */
async function getPageIds(projectId: string): Promise<string[]> {
  const ids = await database.get<string[]>(getPagesKey(projectId));
  return ids ?? [];
}

/**
 * Save page IDs for a project
 */
async function savePageIds(projectId: string, ids: string[]): Promise<void> {
  await database.set(getPagesKey(projectId), ids);
}

/**
 * Get all pages for a project
 */
async function getLocalPages(projectId: string): Promise<LocalPage[]> {
  const pageIds = await getPageIds(projectId);
  const pages = await Promise.all(
    pageIds.map((id) => database.get<LocalPage>(getPageKey(projectId, id))),
  );
  return pages
    .filter((p): p is LocalPage => p !== undefined)
    .map((p) => ({ ...p, nodesJson: migrateSavedNodesJson(p.nodesJson) }));
}

/**
 * Get pages as summary list
 */
async function getLocalPagesAsList(projectId: string): Promise<LocalPageSummary[]> {
  const pages = await getLocalPages(projectId);
  return pages
    .map((p) => ({
      id: p.id,
      name: p.name,
      updatedAt: p.updatedAt,
      isLocal: true as const,
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

/**
 * Create a new local page
 */
async function createLocalPage(projectId: string, name: string): Promise<LocalPage> {
  const pageIds = await getPageIds(projectId);

  const newPage: LocalPage = {
    id: randomUuid(),
    projectId,
    name,
    nodesJson: createDefaultPageNodes(),
    settings: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Save page data
  await database.set(getPageKey(projectId, newPage.id), newPage);

  // Add to page IDs list
  pageIds.push(newPage.id);
  await savePageIds(projectId, pageIds);

  return newPage;
}

/**
 * Get a single local page
 */
async function getLocalPage(projectId: string, pageId: string): Promise<LocalPage | null> {
  const page = await database.get<LocalPage>(getPageKey(projectId, pageId));
  if (!page) return null;
  return { ...page, nodesJson: migrateSavedNodesJson(page.nodesJson) };
}

/**
 * Update a local page
 */
async function updateLocalPage(
  projectId: string,
  pageId: string,
  data: Partial<Pick<LocalPage, "name" | "nodesJson" | "settings">>,
): Promise<LocalPage | null> {
  const page = await getLocalPage(projectId, pageId);
  if (!page) return null;

  const updatedPage: LocalPage = {
    ...page,
    ...data,
    updatedAt: new Date().toISOString(),
  };

  await database.set(getPageKey(projectId, pageId), updatedPage);
  return updatedPage;
}

/**
 * Delete a local page
 */
async function deleteLocalPage(projectId: string, pageId: string): Promise<boolean> {
  const pageIds = await getPageIds(projectId);
  const index = pageIds.indexOf(pageId);

  if (index === -1) return false;

  // Remove from list
  pageIds.splice(index, 1);
  await savePageIds(projectId, pageIds);

  // Delete page data
  await database.delete(getPageKey(projectId, pageId));

  return true;
}

/**
 * Delete all pages for a project
 */
async function deleteAllPagesForProject(projectId: string): Promise<void> {
  const pageIds = await getPageIds(projectId);

  // Delete all page data
  await Promise.all(pageIds.map((id) => database.delete(getPageKey(projectId, id))));

  // Delete page IDs list
  await database.delete(getPagesKey(projectId));
}

// React Query hooks

export function useQueryLocalPages(projectId: string | null) {
  return useQuery({
    queryKey: ["guest", "project", projectId, "pages"],
    queryFn: () => (projectId ? getLocalPagesAsList(projectId) : []),
    enabled: !!projectId,
  });
}

export function useQueryLocalPage(projectId: string | null, pageId: string | null) {
  return useQuery({
    queryKey: ["guest", "project", projectId, "page", pageId],
    queryFn: () => (projectId && pageId ? getLocalPage(projectId, pageId) : null),
    enabled: !!projectId && !!pageId,
    // Prevent automatic refetches while editing to avoid overwriting local changes
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}

export function useMutationCreateLocalPage() {
  return useMutation({
    mutationFn: ({ projectId, name }: { projectId: string; name: string }) =>
      createLocalPage(projectId, name),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "pages"],
      });
    },
  });
}

export function useMutationUpdateLocalPage() {
  return useMutation({
    mutationFn: ({
      projectId,
      pageId,
      data,
    }: {
      projectId: string;
      pageId: string;
      data: Partial<Pick<LocalPage, "name" | "nodesJson" | "settings">>;
    }) => updateLocalPage(projectId, pageId, data),
    onSuccess: async (_, variables) => {
      // Editing a page is editing its project: the start page sorts and dates projects by it
      await localProjects.update(variables.projectId, {});
      void queryClient.invalidateQueries({ queryKey: ["guest", "projects"] });
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "pages"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "page", variables.pageId],
      });
    },
  });
}

export function useMutationDeleteLocalPage() {
  return useMutation({
    mutationFn: ({ projectId, pageId }: { projectId: string; pageId: string }) =>
      deleteLocalPage(projectId, pageId),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "pages"],
      });
    },
  });
}

// Export utilities
export const localPages = {
  getAll: getLocalPages,
  getAsList: getLocalPagesAsList,
  get: getLocalPage,
  create: createLocalPage,
  update: updateLocalPage,
  delete: deleteLocalPage,
  deleteAllForProject: deleteAllPagesForProject,
};
