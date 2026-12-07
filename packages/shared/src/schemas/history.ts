import { z } from "zod";
import { PageNodeSchema, PageSettingsSchema } from "./pages";

/**
 * Change types for history entries
 */
export const ChangeTypeSchema = z.enum(["create", "update", "restore", "import"]);
export type ChangeType = z.infer<typeof ChangeTypeSchema>;

/**
 * User info included in history entries
 */
export const HistoryUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  avatarFilename: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});

export type HistoryUser = z.infer<typeof HistoryUserSchema>;

/**
 * Page History entry schema
 */
export const PageHistorySchema = z.object({
  id: z.string(),
  pageId: z.string(),
  userId: z.string().nullable(),
  nodesJson: z.array(PageNodeSchema),
  settings: PageSettingsSchema.nullable(),
  changeType: ChangeTypeSchema,
  description: z.string().nullable(),
  createdAt: z.string(), // ISO date string
  user: HistoryUserSchema.nullable(),
});

export type PageHistoryEntry = z.infer<typeof PageHistorySchema>;

/**
 * Theme History entry schema
 */
export const ThemeHistorySchema = z.object({
  id: z.string(),
  themeId: z.string(),
  userId: z.string().nullable(),
  json: z.record(z.string(), z.unknown()), // MantineThemeOverride
  changeType: ChangeTypeSchema,
  description: z.string().nullable(),
  createdAt: z.string(), // ISO date string
  user: HistoryUserSchema.nullable(),
});

export type ThemeHistoryEntry = z.infer<typeof ThemeHistorySchema>;

/**
 * Request schema to get page history
 */
export const GetPageHistorySchema = z.object({
  pageId: z.string().cuid(),
  limit: z.number().min(1).max(100).optional().default(50),
  cursor: z.string().optional(), // For pagination
});

export type GetPageHistoryData = z.infer<typeof GetPageHistorySchema>;

/**
 * Request schema to get theme history
 */
export const GetThemeHistorySchema = z.object({
  themeId: z.string().cuid(),
  limit: z.number().min(1).max(100).optional().default(50),
  cursor: z.string().optional(), // For pagination
});

export type GetThemeHistoryData = z.infer<typeof GetThemeHistorySchema>;

/**
 * Request schema to restore a page to a previous version
 */
export const RestorePageHistorySchema = z.object({
  pageId: z.string().cuid(),
  historyId: z.string().cuid(), // ID of the history entry to restore
});

export type RestorePageHistoryData = z.infer<typeof RestorePageHistorySchema>;

/**
 * Request schema to restore a theme to a previous version
 */
export const RestoreThemeHistorySchema = z.object({
  themeId: z.string().cuid(),
  historyId: z.string().cuid(), // ID of the history entry to restore
});

export type RestoreThemeHistoryData = z.infer<typeof RestoreThemeHistorySchema>;
