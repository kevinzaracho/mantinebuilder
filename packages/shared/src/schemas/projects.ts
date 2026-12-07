import { z } from "zod";

/**
 * Project ID validation schema (CUID format)
 */
export const ProjectIdSchema = z.cuid();

/**
 * New project request schema
 */
export const NewProjectSchema = z.object({
  name: z.string().min(1).max(255),
});

export type NewProjectData = z.infer<typeof NewProjectSchema>;

/**
 * Rename project request schema
 */
export const RenameProjectSchema = z.object({
  projectId: ProjectIdSchema,
  name: z.string().min(1).max(255),
});

export type RenameProjectData = z.infer<typeof RenameProjectSchema>;

/**
 * Delete project request schema
 */
export const DeleteProjectSchema = z.object({
  projectId: ProjectIdSchema,
});

export type DeleteProjectData = z.infer<typeof DeleteProjectSchema>;

/**
 * View project details request schema
 */
export const ViewProjectSchema = z.object({
  projectId: ProjectIdSchema,
});

export type ViewProjectData = z.infer<typeof ViewProjectSchema>;

/**
 * Set home page for a project
 */
export const SetHomePageSchema = z.object({
  projectId: ProjectIdSchema,
  pageId: z.string().cuid().nullable(),
});

export type SetHomePageData = z.infer<typeof SetHomePageSchema>;

/**
 * List project themes request schema
 */
export const ListProjectThemesSchema = z.object({
  projectId: ProjectIdSchema,
});

export type ListProjectThemesData = z.infer<typeof ListProjectThemesSchema>;
