import { z } from "zod";
import { PageIdSchema, PageNodeSchema, PageSettingsSchema } from "./pages";
import { ProjectIdSchema } from "./projects";

/**
 * Preview ID validation schema (CUID format)
 */
export const PreviewIdSchema = z.string().cuid();

/**
 * Create preview request schema
 * Creates an immutable snapshot of a page for sharing
 */
export const CreatePreviewSchema = z.object({
  pageId: PageIdSchema,
  expiresAt: z.string().datetime().optional(), // ISO date string
  isPublic: z.boolean().default(true),
});

export type CreatePreviewData = z.infer<typeof CreatePreviewSchema>;

/**
 * Create preview from nodes (without source page)
 * Useful for previewing unsaved changes
 */
export const CreatePreviewFromNodesSchema = z.object({
  nodesJson: z.array(PageNodeSchema),
  settings: PageSettingsSchema,
  themeJson: z.record(z.string(), z.unknown()).optional(),
  pageName: z.string().min(1).max(100),
  sourcePageId: PageIdSchema.optional(),
  sourceProjectId: ProjectIdSchema.optional(),
  expiresAt: z.string().datetime().optional(),
  isPublic: z.boolean().default(true),
});

export type CreatePreviewFromNodesData = z.infer<typeof CreatePreviewFromNodesSchema>;

/**
 * Get preview request schema
 */
export const GetPreviewSchema = z.object({
  previewId: PreviewIdSchema,
});

export type GetPreviewData = z.infer<typeof GetPreviewSchema>;

/**
 * List previews for a page
 */
export const ListPreviewsByPageSchema = z.object({
  pageId: PageIdSchema,
});

export type ListPreviewsByPageData = z.infer<typeof ListPreviewsByPageSchema>;

/**
 * List previews for current user
 */
export const ListMyPreviewsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  cursor: PreviewIdSchema.optional(),
});

export type ListMyPreviewsData = z.infer<typeof ListMyPreviewsSchema>;

/**
 * Delete preview request schema
 */
export const DeletePreviewSchema = z.object({
  previewId: PreviewIdSchema,
});

export type DeletePreviewData = z.infer<typeof DeletePreviewSchema>;

/**
 * Update preview settings (limited updates allowed)
 */
export const UpdatePreviewSchema = z.object({
  previewId: PreviewIdSchema,
  expiresAt: z.string().datetime().nullable().optional(),
  isPublic: z.boolean().optional(),
});

export type UpdatePreviewData = z.infer<typeof UpdatePreviewSchema>;

/**
 * Preview response type
 * Returned when fetching a preview
 */
export const PreviewResponseSchema = z.object({
  id: z.string().cuid(),
  nodesJson: z.array(PageNodeSchema),
  settings: PageSettingsSchema,
  themeJson: z.record(z.string(), z.unknown()).nullable(),
  pageName: z.string(),
  sourcePageId: z.string().cuid().nullable(),
  sourceProjectId: z.string().cuid().nullable(),
  createdById: z.string().cuid().nullable(),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable(),
  isPublic: z.boolean(),
  viewCount: z.number().int(),
});

export type PreviewResponse = z.infer<typeof PreviewResponseSchema>;

/**
 * Preview list item (summarized version)
 */
export const PreviewListItemSchema = z.object({
  id: z.string().cuid(),
  pageName: z.string(),
  sourcePageId: z.string().cuid().nullable(),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime().nullable(),
  isPublic: z.boolean(),
  viewCount: z.number().int(),
});

export type PreviewListItem = z.infer<typeof PreviewListItemSchema>;
