/**
 * History-related types
 */

import type { PageHistoryEntry, ThemeHistoryEntry } from "../schemas/history";

/**
 * Response for getting page history list
 */
export interface GetPageHistoryResponse {
  history: PageHistoryEntry[];
  nextCursor?: string;
  hasMore: boolean;
}

/**
 * Response for getting theme history list
 */
export interface GetThemeHistoryResponse {
  history: ThemeHistoryEntry[];
  nextCursor?: string;
  hasMore: boolean;
}

/**
 * Response for restoring a page
 */
export interface RestorePageResponse {
  success: true;
  pageId: string;
  restoredFromId: string;
  updatedAt: string;
}

/**
 * Response for restoring a theme
 */
export interface RestoreThemeResponse {
  success: true;
  themeId: string;
  restoredFromId: string;
  updatedAt: string;
}
