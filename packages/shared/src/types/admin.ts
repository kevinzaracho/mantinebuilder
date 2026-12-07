/**
 * Admin setup status response
 */
export interface AdminSetupStatusResponse {
  adminExists: boolean;
}

/**
 * Admin session user info
 */
export interface AdminSessionUser {
  email: string;
  username: string;
}

/**
 * Admin dashboard statistics
 */
export interface AdminDashboardStats {
  totalUsers: number;
  totalProjects: number;
  totalThemes: number;
  totalPages: number;
  activeSessionsCount: number;
  recentSignups: { date: string; count: number }[];
}

/**
 * Admin user list item
 */
export interface AdminUserListItem {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  createdAt: string;
  projectCount: number;
}

/**
 * Admin user detail
 */
export interface AdminUserDetail {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  locale: string;
  createdAt: string;
  updatedAt: string;
  projects: {
    id: string;
    name: string;
    role: string;
    createdAt: string;
  }[];
  sessionCount: number;
}

/**
 * Admin project list item
 */
export interface AdminProjectListItem {
  id: string;
  name: string;
  ownerUsername: string;
  memberCount: number;
  themeCount: number;
  pageCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Admin project detail
 */
export interface AdminProjectDetail {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  members: {
    username: string;
    email: string;
    role: string;
    avatarUrl: string | null;
  }[];
  themes: {
    id: string;
    name: string;
    updatedAt: string;
  }[];
  pages: {
    id: string;
    name: string;
    updatedAt: string;
  }[];
}

/**
 * Admin session list item
 */
export interface AdminSessionListItem {
  id: string;
  username: string;
  email: string;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

/**
 * Admin error log list item
 */
export interface AdminErrorLogItem {
  id: string;
  message: string;
  stack: string | null;
  source: string;
  level: string;
  userAgent: string | null;
  url: string | null;
  fingerprint: string | null;
  createdAt: string;
}

/**
 * Admin review list item
 */
export interface AdminReviewItem {
  id: string;
  rating: string;
  comment: string | null;
  userId: string | null;
  userAgent: string | null;
  createdAt: string;
}

/**
 * Paginated response wrapper for admin lists
 */
export interface AdminPaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
