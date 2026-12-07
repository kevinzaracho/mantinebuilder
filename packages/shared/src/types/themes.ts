import type { MantineThemeOverride } from "../schemas/mantine-theme";

/**
 * Theme summary (used in lists)
 */
export interface ThemeSummary {
  id: string;
  name: string;
  updatedAt: string;
}

/**
 * Theme edit response (for editor)
 */
export interface ThemeEditResponse {
  name: string;
  json: MantineThemeOverride | null;
}

/**
 * Current theme response
 */
export interface CurrentThemeResponse {
  themeId: string;
  name: string;
  json: Record<string, unknown>;
}

/**
 * Create theme response
 */
export interface CreateThemeResponse {
  id: string;
  name: string;
  isCurrentTheme: boolean;
}

/**
 * Set current theme request
 */
export interface SetCurrentThemeRequest {
  projectId: string;
  themeId: string | null;
}
