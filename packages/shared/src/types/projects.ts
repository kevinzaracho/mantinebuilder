import { ProjectRole } from "../roles";
import type { ProjectListSharingFields } from "./sharing";

/**
 * Project member information
 */
export interface ProjectMember {
  username: string;
  role: ProjectRole;
  avatarUrl?: string;
}

/**
 * Theme summary information
 */
export interface CurrentTheme {
  id: string;
  name: string;
}

/**
 * Project list item (used in dashboard). The sharing fields (role, member count, avatars) come
 * from GET /api/projects/list.
 */
export interface ProjectListItem extends ProjectListSharingFields {
  id: string;
  name: string;
  yourRole: ProjectRole;
  updatedAt: string;
  currentTheme: CurrentTheme | null;
}

/**
 * Complete project details response
 */
export interface ProjectDetails {
  projectId: string;
  name: string;
  yourRole: ProjectRole;
  members: ProjectMember[];
  currentTheme: CurrentTheme | null;
  homePageId: string | null;
}

/**
 * Create project response
 */
export interface CreateProjectResponse {
  id: string;
  name: string;
}

/**
 * Rename project response
 */
export interface RenameProjectResponse {
  id: string;
  name: string;
  updatedAt: string;
}
