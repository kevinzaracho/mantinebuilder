import { z } from "zod";
import { ProjectIdSchema } from "./projects";

/**
 * Page ID validation schema (CUID format)
 */
export const PageIdSchema = z.string().cuid();

/**
 * Page Settings schema
 * Canvas settings, editor preferences, etc.
 */
export const PageSettingsSchema = z
  .object({
    canvas: z
      .object({
        backgroundColor: z.string().optional(),
      })
      .optional(),
  })
  .optional();

export type PageSettings = z.infer<typeof PageSettingsSchema>;

/**
 * Page Node Meta schema
 * Optional metadata for nodes in the editor
 */
export const PageNodeMetaSchema = z
  .object({
    locked: z.boolean().optional(),
    internal: z.boolean().optional(),
    label: z.string().optional(),
    _hidden: z.boolean().optional(),
  })
  .optional();

/**
 * Page Node schema (recursive)
 * Represents a single component in the page tree
 */
export interface PageNode {
  id: string;
  type: string;
  props?: Record<string, unknown> | undefined;
  children?: PageNode[] | undefined;
  meta?:
    | {
        locked?: boolean | undefined;
        internal?: boolean | undefined;
        label?: string | undefined;
        _hidden?: boolean | undefined;
      }
    | undefined;
}

export const PageNodeSchema: z.ZodType<PageNode> = z.lazy(() =>
  z.object({
    id: z.string().uuid(),
    type: z.string().min(1),
    props: z.record(z.string(), z.unknown()).optional(),
    children: z.array(PageNodeSchema).optional(),
    meta: PageNodeMetaSchema,
  }),
);

/**
 * List pages request schema
 */
export const ListPagesSchema = z.object({
  projectId: ProjectIdSchema,
});

export type ListPagesData = z.infer<typeof ListPagesSchema>;

/**
 * Get page request schema
 */
export const GetPageSchema = z.object({
  pageId: PageIdSchema,
});

export type GetPageData = z.infer<typeof GetPageSchema>;

/**
 * New page request schema
 */
export const NewPageSchema = z.object({
  projectId: ProjectIdSchema,
  name: z.string().min(1).max(100),
  nodesJson: z.array(PageNodeSchema).optional(),
});

export type NewPageData = z.infer<typeof NewPageSchema>;

/**
 * Update page request schema
 */
export const UpdatePageSchema = z
  .object({
    pageId: PageIdSchema,
    name: z.string().min(1).max(100).optional(),
    nodesJson: z.array(PageNodeSchema).optional(),
    settings: PageSettingsSchema,
  })
  .refine(
    (payload) =>
      payload.name !== undefined ||
      payload.nodesJson !== undefined ||
      payload.settings !== undefined,
    {
      message: "No fields to update",
      path: ["nodesJson"],
    },
  );

export type UpdatePageData = z.infer<typeof UpdatePageSchema>;

/**
 * Delete page request schema
 */
export const DeletePageSchema = z.object({
  pageId: PageIdSchema,
});

export type DeletePageData = z.infer<typeof DeletePageSchema>;

/**
 * Duplicate page request schema
 */
export const DuplicatePageSchema = z.object({
  pageId: PageIdSchema,
  name: z.string().min(1).max(100).optional(),
});

export type DuplicatePageData = z.infer<typeof DuplicatePageSchema>;

/**
 * Default empty page nodes (blank page template)
 */
export function createDefaultPageNodes(): PageNode[] {
  return [];
}
