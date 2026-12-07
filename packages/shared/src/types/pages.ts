import type { PageNode, PageSettings } from "../schemas/pages";

/**
 * Page summary (used in lists)
 */
export interface PageSummary {
  id: string;
  name: string;
  updatedAt: string;
}

/**
 * Page details response (for editor)
 * nodesJson can be either array (new format) or single object (old format)
 */
export interface PageDetailsResponse {
  id: string;
  name: string;
  nodesJson: PageNode[] | PageNode;
  settings?: PageSettings | null;
  updatedAt: string;
}

/**
 * Create page response
 */
export interface CreatePageResponse {
  id: string;
  name: string;
}

/**
 * Update page response
 */
export interface UpdatePageResponse {
  id: string;
  name: string;
  updatedAt: string;
}

/**
 * Duplicate page response
 */
export interface DuplicatePageResponse {
  id: string;
  name: string;
}
