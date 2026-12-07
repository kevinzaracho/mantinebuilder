import { z } from "zod";
import { MantineThemeOverrideSchema } from "./mantine-theme";
import { ProjectIdSchema } from "./projects";

/**
 * Theme ID validation schema (CUID format)
 */
export const ThemeIdSchema = z.cuid();

/**
 * New theme request schema
 */
export const NewThemeSchema = z.object({
  projectId: ProjectIdSchema,
  name: z.string().min(1).max(100),
  json: MantineThemeOverrideSchema.optional(),
  setAsCurrentTheme: z.boolean().optional().default(false),
});

export type NewThemeData = z.infer<typeof NewThemeSchema>;

/**
 * Update theme request schema
 */
export const UpdateThemeSchema = z
  .object({
    themeId: ThemeIdSchema,
    name: z.string().min(1).max(100).optional(),
    json: MantineThemeOverrideSchema.optional(),
  })
  .refine((payload) => payload.name !== undefined || payload.json !== undefined, {
    message: "No fields to update",
    path: ["json"],
  });

export type UpdateThemeData = z.infer<typeof UpdateThemeSchema>;

/**
 * Get theme request schema
 */
export const GetThemeSchema = z.object({
  themeId: ThemeIdSchema,
});

export type GetThemeData = z.infer<typeof GetThemeSchema>;

/**
 * Delete theme request schema
 */
export const DeleteThemeSchema = z.object({
  themeId: ThemeIdSchema,
});

export type DeleteThemeData = z.infer<typeof DeleteThemeSchema>;

/**
 * Set current theme request schema
 */
export const SetCurrentThemeSchema = z.object({
  projectId: ProjectIdSchema,
  themeId: ThemeIdSchema.nullable(),
});

export type SetCurrentThemeData = z.infer<typeof SetCurrentThemeSchema>;

/**
 * Get current theme request schema
 */
export const GetCurrentThemeSchema = z.object({
  projectId: ProjectIdSchema,
});

export type GetCurrentThemeData = z.infer<typeof GetCurrentThemeSchema>;
