import { randomUuid } from "@mantinebuilder/shared/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { database } from "./database";
import { queryClient } from "@providers/query/client";

const DB_KEY_PROJECTS = "guest:projects";

/**
 * Local project stored in IndexedDB for guest mode
 */
export interface LocalProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Local project with additional metadata for list display
 */
export interface LocalProjectListItem extends LocalProject {
  yourRole: "owner"; // Always owner for local projects
  currentTheme: { id: string; name: string } | null;
  isLocal: true; // Flag to identify local projects
}

/**
 * Get all local projects
 */
async function getLocalProjects(): Promise<LocalProject[]> {
  const projects = await database.get<LocalProject[]>(DB_KEY_PROJECTS);
  return projects ?? [];
}

/**
 * Save all local projects
 */
async function saveLocalProjects(projects: LocalProject[]): Promise<void> {
  await database.set(DB_KEY_PROJECTS, projects);
}

/**
 * Create a new local project
 */
async function createLocalProject(name: string): Promise<LocalProject> {
  const projects = await getLocalProjects();

  const newProject: LocalProject = {
    id: randomUuid(),
    name,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  projects.push(newProject);
  await saveLocalProjects(projects);

  return newProject;
}

/**
 * Get a single local project by ID
 */
async function getLocalProject(id: string): Promise<LocalProject | null> {
  const projects = await getLocalProjects();
  return projects.find((p) => p.id === id) ?? null;
}

/**
 * Update a local project
 */
async function updateLocalProject(
  id: string,
  data: Partial<Pick<LocalProject, "name">>,
): Promise<LocalProject | null> {
  const projects = await getLocalProjects();
  const index = projects.findIndex((p) => p.id === id);

  if (index === -1) return null;

  projects[index] = {
    ...projects[index],
    ...data,
    updatedAt: new Date().toISOString(),
  };

  await saveLocalProjects(projects);
  return projects[index];
}

/**
 * Delete a local project
 */
async function deleteLocalProject(id: string): Promise<boolean> {
  const projects = await getLocalProjects();
  const index = projects.findIndex((p) => p.id === id);

  if (index === -1) return false;

  projects.splice(index, 1);
  await saveLocalProjects(projects);

  // Also delete associated pages and themes
  await database.delete(`guest:project:${id}:pages`);
  await database.delete(`guest:project:${id}:themes`);

  return true;
}

/**
 * Check if there are any local projects (useful to detect returning guest users)
 */
async function hasLocalProjects(): Promise<boolean> {
  const projects = await getLocalProjects();
  return projects.length > 0;
}

/**
 * Convert local projects to list items format
 */
async function getLocalProjectsAsList(): Promise<LocalProjectListItem[]> {
  const projects = await getLocalProjects();

  // Get themes for each project to find current theme
  const listItems: LocalProjectListItem[] = await Promise.all(
    projects.map(async (project) => {
      const themes = await database.get<Array<{ id: string; name: string }>>(
        `guest:project:${project.id}:themes`,
      );

      return {
        ...project,
        yourRole: "owner" as const,
        currentTheme: themes?.[0] ?? null,
        isLocal: true as const,
      };
    }),
  );

  // Sort by updatedAt descending
  return listItems.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

// React Query hooks

export function useQueryLocalProjects() {
  return useQuery({
    queryKey: ["guest", "projects"],
    queryFn: getLocalProjectsAsList,
  });
}

export function useQueryLocalProject(id: string | null) {
  return useQuery({
    queryKey: ["guest", "project", id],
    queryFn: () => (id ? getLocalProject(id) : null),
    enabled: !!id,
  });
}

export function useMutationCreateLocalProject() {
  return useMutation({
    mutationFn: (name: string) => createLocalProject(name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["guest", "projects"] });
    },
  });
}

export function useMutationUpdateLocalProject() {
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Pick<LocalProject, "name">> }) =>
      updateLocalProject(id, data),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["guest", "projects"] });
      void queryClient.invalidateQueries({ queryKey: ["guest", "project", variables.id] });
    },
  });
}

export function useMutationDeleteLocalProject() {
  return useMutation({
    mutationFn: (id: string) => deleteLocalProject(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["guest", "projects"] });
    },
  });
}

// Export utilities
export const localProjects = {
  getAll: getLocalProjects,
  getAsList: getLocalProjectsAsList,
  get: getLocalProject,
  create: createLocalProject,
  update: updateLocalProject,
  delete: deleteLocalProject,
  hasAny: hasLocalProjects,
};
