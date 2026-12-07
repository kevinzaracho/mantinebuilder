/**
 * Project member roles
 *
 * Role hierarchy (lowest to highest permissions):
 * - viewer: Solo ver
 * - editor: Ver + editar themes + cambiar tema actual  
 * - owner: Todo (crear, editar, borrar proyecto/themes)
 */

export const ProjectRole = {
  OWNER: "owner",
  EDITOR: "editor",
  VIEWER: "viewer",
} as const;

export type ProjectRole = (typeof ProjectRole)[keyof typeof ProjectRole];

/**
 * Role hierarchy - higher index = more permissions
 */
const ROLE_HIERARCHY: ProjectRole[] = [ProjectRole.VIEWER, ProjectRole.EDITOR, ProjectRole.OWNER];

/**
 * Role permissions interface
 */
export interface RolePermissions {
  canView: boolean;
  canEdit: boolean;
  canChangeCurrentTheme: boolean;
  canCreateTheme: boolean;
  canDeleteTheme: boolean;
  canRenameTheme: boolean;
  canDeleteProject: boolean;
  canRenameProject: boolean;
  canInviteMembers: boolean;
  canRemoveMembers: boolean;
}

/**
 * Get all permissions for a given role
 */
export function getRolePermissions(role: string | undefined): RolePermissions {
  const safeRole = role as ProjectRole;

  const isOwnerRole = safeRole === ProjectRole.OWNER;
  const isEditorRole = safeRole === ProjectRole.EDITOR;
  const canEditContent = isOwnerRole || isEditorRole;

  return {
    canView: true, // Everyone can view
    canEdit: canEditContent,
    canChangeCurrentTheme: canEditContent,
    canCreateTheme: isOwnerRole,
    canDeleteTheme: isOwnerRole,
    canRenameTheme: isOwnerRole,
    canDeleteProject: isOwnerRole,
    canRenameProject: isOwnerRole,
    canInviteMembers: isOwnerRole,
    canRemoveMembers: isOwnerRole,
  };
}

/**
 * Check if a role has at least the required permission level
 */
export function hasMinimumRole(userRole: string, requiredRole: ProjectRole): boolean {
  const userRoleIndex = ROLE_HIERARCHY.indexOf(userRole as ProjectRole);
  const requiredRoleIndex = ROLE_HIERARCHY.indexOf(requiredRole);

  if (userRoleIndex === -1) return false;

  return userRoleIndex >= requiredRoleIndex;
}

/**
 * Check if a role is exactly the specified role
 */
export function isRole(userRole: string, role: ProjectRole): boolean {
  return userRole === role;
}

/**
 * Validate that a string is a valid role
 */
export function isValidRole(role: string): role is ProjectRole {
  return Object.values(ProjectRole).includes(role as ProjectRole);
}

/**
 * Check if role is owner
 */
export function isOwner(role: string | undefined): boolean {
  return role === ProjectRole.OWNER;
}

/**
 * Check if role can edit (owner or editor)
 */
export function canEdit(role: string | undefined): boolean {
  return role === ProjectRole.OWNER || role === ProjectRole.EDITOR;
}

/**
 * Check if role is viewer only
 */
export function isViewer(role: string | undefined): boolean {
  return role === ProjectRole.VIEWER;
}
