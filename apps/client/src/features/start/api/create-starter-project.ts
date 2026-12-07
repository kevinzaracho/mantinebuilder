/**
 * Creates a project the way a new person expects to start: a project, a default theme set as the
 * current theme, and a "Home" page (optionally filled from a page template) that is the project's
 * home page. Guests get the same shape in the local database. The caller opens the editor.
 */

import { randomUuid } from "@mantinebuilder/shared/utils";
import { apiPost, apiPut } from "@lib/api/api-client";
import { localPages, localProjects, localThemes } from "@lib/storage";
import { queryClient } from "@providers/query/client";
import type { PageNode } from "@shared/schemas";
import type { CreatePageResponse, CreateProjectResponse } from "@shared/types";

export interface StarterProjectOptions {
  name: string;
  /** Name of the default theme, in the UI language. */
  themeName: string;
  /** Name of the home page, in the UI language. */
  pageName: string;
  /** Initial nodes of the home page (a page template). Empty for a blank page. */
  nodes?: PageNode[];
  /** Guests (signed out) create the project in this browser. */
  isLocal: boolean;
}

export interface StarterProjectResult {
  projectId: string;
  pageId: string;
  isLocal: boolean;
}

const UUID_IN_JSON = /"id":"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/g;

/**
 * Template nodes carry fixed ids. Every instance needs its own, so each distinct id is replaced by
 * a fresh one, consistently across the tree (references between nodes keep working).
 */
export function withFreshNodeIds(nodes: PageNode[]): PageNode[] {
  if (nodes.length === 0) return [];
  const replacements = new Map<string, string>();
  const json = JSON.stringify(nodes).replace(UUID_IN_JSON, (_match, id: string) => {
    let next = replacements.get(id);
    if (!next) {
      next = randomUuid();
      replacements.set(id, next);
    }
    return `"id":"${next}"`;
  });
  return JSON.parse(json) as PageNode[];
}

export async function createStarterProject(
  options: StarterProjectOptions,
): Promise<StarterProjectResult> {
  return options.isLocal ? createLocalStarter(options) : createCloudStarter(options);
}

async function createCloudStarter(options: StarterProjectOptions): Promise<StarterProjectResult> {
  const project = await apiPost<CreateProjectResponse>("/projects/new", { name: options.name });

  await apiPost("/projects/themes/new", {
    projectId: project.id,
    name: options.themeName,
    setAsCurrentTheme: true,
    json: {},
  });

  const page = await apiPost<CreatePageResponse>("/pages/new", {
    projectId: project.id,
    name: options.pageName,
    nodesJson: withFreshNodeIds(options.nodes ?? []),
  });

  // The project already exists and is usable, so a failed home-page assignment must not strand the
  // person on an error. The page is the project's only page, and the editor can set it again.
  await apiPut("/projects/set-home", { projectId: project.id, pageId: page.id }).catch(
    () => undefined,
  );

  void queryClient.invalidateQueries({ queryKey: ["projects/list"] });
  return { projectId: project.id, pageId: page.id, isLocal: false };
}

async function createLocalStarter(options: StarterProjectOptions): Promise<StarterProjectResult> {
  const project = await localProjects.create(options.name);
  // The first theme of a local project becomes its current theme.
  await localThemes.create(project.id, options.themeName, {});
  const page = await localPages.create(project.id, options.pageName);

  const nodes = withFreshNodeIds(options.nodes ?? []);
  if (nodes.length > 0) {
    await localPages.update(project.id, page.id, { nodesJson: nodes });
  }

  void queryClient.invalidateQueries({ queryKey: ["guest"] });
  return { projectId: project.id, pageId: page.id, isLocal: true };
}

/** Where the editor for a freshly created project lives. */
export function editorPathFor(result: StarterProjectResult): string {
  const base = `/project/${result.projectId}/page/${result.pageId}`;
  return result.isLocal ? `${base}?local=true` : base;
}
