import { randomUuid } from "@mantinebuilder/shared/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { database } from "./database";
import { queryClient } from "@providers/query/client";
import type { MantineThemeOverride } from "@shared/schemas";

/**
 * Get the database key for themes of a project
 */
function getThemesKey(projectId: string): string {
  return `guest:project:${projectId}:themes`;
}

/**
 * Get the database key for a single theme
 */
function getThemeKey(projectId: string, themeId: string): string {
  return `guest:project:${projectId}:theme:${themeId}`;
}

/**
 * Get the database key for current theme of a project
 */
function getCurrentThemeKey(projectId: string): string {
  return `guest:project:${projectId}:currentTheme`;
}

/**
 * Local theme stored in IndexedDB for guest mode
 */
export interface LocalTheme {
  id: string;
  projectId: string;
  name: string;
  json: MantineThemeOverride;
  createdAt: string;
  updatedAt: string;
}

/**
 * Local theme summary for list display
 */
export interface LocalThemeSummary {
  id: string;
  name: string;
  updatedAt: string;
  isLocal: true;
}

/**
 * Get theme IDs for a project
 */
async function getThemeIds(projectId: string): Promise<string[]> {
  const ids = await database.get<string[]>(getThemesKey(projectId));
  return ids ?? [];
}

/**
 * Save theme IDs for a project
 */
async function saveThemeIds(projectId: string, ids: string[]): Promise<void> {
  await database.set(getThemesKey(projectId), ids);
}

/**
 * Get all themes for a project
 */
async function getLocalThemes(projectId: string): Promise<LocalTheme[]> {
  const themeIds = await getThemeIds(projectId);
  const themes = await Promise.all(
    themeIds.map((id) => database.get<LocalTheme>(getThemeKey(projectId, id))),
  );
  return themes.filter((t): t is LocalTheme => t !== undefined);
}

/**
 * Get themes as summary list
 */
async function getLocalThemesAsList(projectId: string): Promise<LocalThemeSummary[]> {
  const themes = await getLocalThemes(projectId);
  return themes
    .map((t) => ({
      id: t.id,
      name: t.name,
      updatedAt: t.updatedAt,
      isLocal: true as const,
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

/**
 * Create a new local theme
 */
async function createLocalTheme(
  projectId: string,
  name: string,
  json: MantineThemeOverride = {},
): Promise<LocalTheme> {
  const themeIds = await getThemeIds(projectId);

  const newTheme: LocalTheme = {
    id: randomUuid(),
    projectId,
    name,
    json,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Save theme data
  await database.set(getThemeKey(projectId, newTheme.id), newTheme);

  // Add to theme IDs list
  themeIds.push(newTheme.id);
  await saveThemeIds(projectId, themeIds);

  // If this is the first theme, set it as current
  const currentThemeId = await getCurrentThemeId(projectId);
  if (!currentThemeId) {
    await setCurrentThemeId(projectId, newTheme.id);
  }

  return newTheme;
}

/**
 * Get a single local theme
 */
async function getLocalTheme(projectId: string, themeId: string): Promise<LocalTheme | null> {
  const theme = await database.get<LocalTheme>(getThemeKey(projectId, themeId));
  return theme ?? null;
}

/**
 * Update a local theme
 */
async function updateLocalTheme(
  projectId: string,
  themeId: string,
  data: Partial<Pick<LocalTheme, "name" | "json">>,
): Promise<LocalTheme | null> {
  const theme = await getLocalTheme(projectId, themeId);
  if (!theme) return null;

  const updatedTheme: LocalTheme = {
    ...theme,
    ...data,
    updatedAt: new Date().toISOString(),
  };

  await database.set(getThemeKey(projectId, themeId), updatedTheme);
  return updatedTheme;
}

/**
 * Delete a local theme
 */
async function deleteLocalTheme(projectId: string, themeId: string): Promise<boolean> {
  const themeIds = await getThemeIds(projectId);
  const index = themeIds.indexOf(themeId);

  if (index === -1) return false;

  // Remove from list
  themeIds.splice(index, 1);
  await saveThemeIds(projectId, themeIds);

  // Delete theme data
  await database.delete(getThemeKey(projectId, themeId));

  // If this was the current theme, clear it or set another
  const currentThemeId = await getCurrentThemeId(projectId);
  if (currentThemeId === themeId) {
    await setCurrentThemeId(projectId, themeIds[0] ?? null);
  }

  return true;
}

/**
 * Delete all themes for a project
 */
async function deleteAllThemesForProject(projectId: string): Promise<void> {
  const themeIds = await getThemeIds(projectId);

  // Delete all theme data
  await Promise.all(themeIds.map((id) => database.delete(getThemeKey(projectId, id))));

  // Delete theme IDs list and current theme
  await database.delete(getThemesKey(projectId));
  await database.delete(getCurrentThemeKey(projectId));
}

/**
 * Get current theme ID for a project
 */
async function getCurrentThemeId(projectId: string): Promise<string | null> {
  const id = await database.get<string>(getCurrentThemeKey(projectId));
  return id ?? null;
}

/**
 * Set current theme ID for a project
 */
async function setCurrentThemeId(projectId: string, themeId: string | null): Promise<void> {
  if (themeId) {
    await database.set(getCurrentThemeKey(projectId), themeId);
  } else {
    await database.delete(getCurrentThemeKey(projectId));
  }
}

/**
 * Get current theme for a project
 */
async function getCurrentTheme(projectId: string): Promise<LocalTheme | null> {
  const themeId = await getCurrentThemeId(projectId);
  if (!themeId) return null;
  return getLocalTheme(projectId, themeId);
}

// React Query hooks

export function useQueryLocalThemes(projectId: string | null) {
  return useQuery({
    queryKey: ["guest", "project", projectId, "themes"],
    queryFn: () => (projectId ? getLocalThemesAsList(projectId) : []),
    enabled: !!projectId,
  });
}

export function useQueryLocalTheme(projectId: string | null, themeId: string | null) {
  return useQuery({
    queryKey: ["guest", "project", projectId, "theme", themeId],
    queryFn: () => (projectId && themeId ? getLocalTheme(projectId, themeId) : null),
    enabled: !!projectId && !!themeId,
  });
}

export function useQueryLocalCurrentTheme(projectId: string | null) {
  return useQuery({
    queryKey: ["guest", "project", projectId, "currentTheme"],
    queryFn: () => (projectId ? getCurrentTheme(projectId) : null),
    enabled: !!projectId,
  });
}

export function useMutationCreateLocalTheme() {
  return useMutation({
    mutationFn: ({
      projectId,
      name,
      json,
    }: {
      projectId: string;
      name: string;
      json?: MantineThemeOverride;
    }) => createLocalTheme(projectId, name, json),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "themes"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "currentTheme"],
      });
    },
  });
}

export function useMutationUpdateLocalTheme() {
  return useMutation({
    mutationFn: ({
      projectId,
      themeId,
      data,
    }: {
      projectId: string;
      themeId: string;
      data: Partial<Pick<LocalTheme, "name" | "json">>;
    }) => updateLocalTheme(projectId, themeId, data),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "themes"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "theme", variables.themeId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "currentTheme"],
      });
    },
  });
}

export function useMutationDeleteLocalTheme() {
  return useMutation({
    mutationFn: ({ projectId, themeId }: { projectId: string; themeId: string }) =>
      deleteLocalTheme(projectId, themeId),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "themes"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "currentTheme"],
      });
    },
  });
}

export function useMutationSetCurrentLocalTheme() {
  return useMutation({
    mutationFn: ({ projectId, themeId }: { projectId: string; themeId: string | null }) =>
      setCurrentThemeId(projectId, themeId),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["guest", "project", variables.projectId, "currentTheme"],
      });
    },
  });
}

// Export utilities
export const localThemes = {
  getAll: getLocalThemes,
  getAsList: getLocalThemesAsList,
  get: getLocalTheme,
  create: createLocalTheme,
  update: updateLocalTheme,
  delete: deleteLocalTheme,
  deleteAllForProject: deleteAllThemesForProject,
  getCurrentId: getCurrentThemeId,
  setCurrentId: setCurrentThemeId,
  getCurrent: getCurrentTheme,
};
