import { getAdminAuth } from "../../lib/admin-sessions";
import type { AppContext } from "../../env";

export type AdminAccess = { ok: true; adminUserId: string } | { ok: false; response: Response };

/**
 * Admin gate for every /api/admin route except setup, prelogin and sign-in. Returns the
 * response to send when the admin_session cookie is missing or invalid.
 */
export async function requireAdmin(c: AppContext): Promise<AdminAccess> {
  const auth = await getAdminAuth(c);
  if (!auth.authenticated) {
    return { ok: false, response: c.json({ error: true, message: "Unauthorized" }, 401) };
  }
  return { ok: true, adminUserId: auth.adminUserId };
}

export interface Paging {
  page: number;
  pageSize: number;
  offset: number;
}

/**
 * Reads `page` and `pageSize` from the query. Invalid numbers fall back to the defaults
 * (the Node server produced NaN for them). pageSize is clamped to 1..100.
 */
export function parsePaging(url: URL, defaultPageSize: number = 20): Paging {
  const rawPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const rawPageSize = Number.parseInt(
    url.searchParams.get("pageSize") ?? String(defaultPageSize),
    10,
  );
  const page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;
  const pageSize = Number.isFinite(rawPageSize)
    ? Math.min(100, Math.max(1, rawPageSize))
    : defaultPageSize;
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function paginate<T>(items: T[], total: number, paging: Paging): Paginated<T> {
  return {
    items,
    total,
    page: paging.page,
    pageSize: paging.pageSize,
    totalPages: Math.ceil(total / paging.pageSize),
  };
}

/**
 * LIKE pattern for a case-insensitive "contains" search. `!` escapes the wildcards, so the
 * query must use `escape '!'`. Pass an already lowercased search.
 */
export function containsPattern(search: string): string {
  const escaped = search.replace(/[!%_]/g, (character) => `!${character}`);
  return `%${escaped}%`;
}
