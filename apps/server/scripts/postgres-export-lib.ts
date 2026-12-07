/**
 * Pure conversion from former Postgres rows (Prisma column names) to D1 INSERT statements.
 * Used by scripts/export-postgres.ts and covered by test/export/postgres-export.test.ts.
 */
import { createHash } from "node:crypto";

export type Row = Record<string, unknown>;
type SqlValue = string | number | null;

const LEGACY_PASSWORD_ALGO = "bcrypt-legacy";

/** Parent tables first, so foreign keys hold while D1 applies the statements in order. */
export const TABLE_ORDER = [
  "User",
  "Session",
  "EasySignIn",
  "RegisteredCode",
  "RecoveryCode",
  "PendingEmailChange",
  "Project",
  "ProjectUserMember",
  "Theme",
  "ThemeHistory",
  "Page",
  "PageHistory",
  "PagePreview",
  "ErrorLog",
  "ExperienceReview",
  "AdminUser",
  "AdminSession",
  "AdminRegisteredCode",
  "AdminRecoveryCode",
] as const;

export type TableName = (typeof TABLE_ORDER)[number];

export function toMs(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
}

function flag(value: unknown): number {
  return value ? 1 : 0;
}

function asJson(value: unknown): string | null {
  return value === null || value === undefined ? null : JSON.stringify(value);
}

function nullableText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/** Base64url SHA-256 of a raw token. Matches src/lib/crypto.ts sha256Base64Url. */
export function tokenHash(token: unknown): string {
  return createHash("sha256").update(String(token)).digest("base64url");
}

export function sqlLiteral(value: SqlValue): string {
  if (value === null) {
    return "NULL";
  }
  if (typeof value === "number") {
    return String(value);
  }
  return `'${value.replaceAll("'", "''")}'`;
}

export function insertStatement(table: string, row: Record<string, SqlValue>): string {
  const columns = Object.keys(row);
  const values = columns.map((column) => sqlLiteral(row[column] ?? null));
  return `INSERT INTO "${table}" (${columns.map((column) => `"${column}"`).join(", ")}) VALUES (${values.join(", ")});`;
}

type Mapper = (row: Row) => Record<string, SqlValue>;

export const MAPPERS: Record<TableName, Mapper> = {
  User: (row) => ({
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    passwordHash: String(row.password),
    passwordSalt: null,
    passwordIterations: null,
    passwordAlgo: LEGACY_PASSWORD_ALGO,
    avatarFilename: nullableText(row.avatarFilename),
    locale: String(row.locale ?? "en"),
    plan: "free",
    createdAt: toMs(row.createdAt),
    updatedAt: toMs(row.updatedAt),
    deletedAt: toMs(row.deletedAt),
  }),
  Session: (row) => ({
    id: String(row.id),
    tokenHash: tokenHash(row.token),
    userId: String(row.userId),
    userAgent: nullableText(row.userAgent),
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
  }),
  EasySignIn: (row) => ({
    id: String(row.id),
    emails: asJson(row.emails),
    token: String(row.token),
    ua: String(row.ua),
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
  }),
  RegisteredCode: (row) => ({
    id: String(row.id),
    email: String(row.email),
    code: String(row.code),
    expiresAt: toMs(row.expiresAt),
    createdAt: toMs(row.createdAt),
    emailSentCount: Number(row.emailSentCount ?? 1),
    lastEmailSentAt: toMs(row.lastEmailSentAt),
    emailFailed: flag(row.emailFailed),
    resendBlocked: flag(row.resendBlocked),
  }),
  RecoveryCode: (row) => ({
    id: String(row.id),
    email: String(row.email),
    code: String(row.code),
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
  }),
  PendingEmailChange: (row) => ({
    id: String(row.id),
    userId: String(row.userId),
    newEmail: String(row.newEmail),
    code: String(row.code),
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
  }),
  // currentThemeId and homePageId are set afterwards (see buildImportStatements).
  Project: (row) => ({
    id: String(row.id),
    name: String(row.name),
    currentThemeId: null,
    homePageId: null,
    createdAt: toMs(row.createdAt),
    updatedAt: toMs(row.updatedAt),
    deletedAt: toMs(row.deletedAt),
  }),
  ProjectUserMember: (row) => ({
    id: String(row.id),
    userId: String(row.userId),
    projectId: String(row.projectId),
    role: String(row.role),
    createdAt: toMs(row.createdAt),
    updatedAt: toMs(row.updatedAt),
    deletedAt: toMs(row.deletedAt),
  }),
  Theme: (row) => ({
    id: String(row.id),
    name: String(row.name),
    projectId: String(row.projectId),
    json: asJson(row.json),
    createdAt: toMs(row.createdAt),
    updatedAt: toMs(row.updatedAt),
    deletedAt: toMs(row.deletedAt),
  }),
  ThemeHistory: (row) => ({
    id: String(row.id),
    themeId: String(row.themeId),
    userId: nullableText(row.userId),
    json: asJson(row.json),
    changeType: String(row.changeType),
    description: nullableText(row.description),
    createdAt: toMs(row.createdAt),
  }),
  Page: (row) => ({
    id: String(row.id),
    name: String(row.name),
    projectId: String(row.projectId),
    nodesJson: asJson(row.nodesJson),
    settings: asJson(row.settings),
    createdAt: toMs(row.createdAt),
    updatedAt: toMs(row.updatedAt),
    deletedAt: toMs(row.deletedAt),
  }),
  PageHistory: (row) => ({
    id: String(row.id),
    pageId: String(row.pageId),
    userId: nullableText(row.userId),
    nodesJson: asJson(row.nodesJson),
    settings: asJson(row.settings),
    changeType: String(row.changeType),
    description: nullableText(row.description),
    createdAt: toMs(row.createdAt),
  }),
  PagePreview: (row) => ({
    id: String(row.id),
    nodesJson: asJson(row.nodesJson),
    settings: asJson(row.settings),
    themeJson: asJson(row.themeJson),
    pageName: String(row.pageName),
    sourcePageId: nullableText(row.sourcePageId),
    sourceProjectId: nullableText(row.sourceProjectId),
    createdById: nullableText(row.createdById),
    expiresAt: toMs(row.expiresAt),
    isPublic: flag(row.isPublic),
    viewCount: Number(row.viewCount ?? 0),
    createdAt: toMs(row.createdAt),
  }),
  ErrorLog: (row) => ({
    id: String(row.id),
    message: String(row.message),
    stack: nullableText(row.stack),
    source: String(row.source),
    level: String(row.level ?? "error"),
    context: asJson(row.context),
    userId: nullableText(row.userId),
    sessionId: nullableText(row.sessionId),
    userAgent: nullableText(row.userAgent),
    url: nullableText(row.url),
    fingerprint: nullableText(row.fingerprint),
    count: 1,
    lastSeenAt: null,
    createdAt: toMs(row.createdAt),
  }),
  ExperienceReview: (row) => ({
    id: String(row.id),
    rating: String(row.rating),
    comment: nullableText(row.comment),
    userId: nullableText(row.userId),
    sessionId: nullableText(row.sessionId),
    userAgent: nullableText(row.userAgent),
    createdAt: toMs(row.createdAt),
  }),
  AdminUser: (row) => ({
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    passwordHash: String(row.password),
    passwordSalt: null,
    passwordIterations: null,
    passwordAlgo: LEGACY_PASSWORD_ALGO,
    emailVerified: flag(row.emailVerified),
    createdAt: toMs(row.createdAt),
    updatedAt: toMs(row.updatedAt),
  }),
  AdminSession: (row) => ({
    id: String(row.id),
    tokenHash: tokenHash(row.token),
    adminUserId: String(row.adminUserId),
    userAgent: nullableText(row.userAgent),
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
  }),
  AdminRegisteredCode: (row) => ({
    id: String(row.id),
    email: String(row.email),
    code: String(row.code),
    expiresAt: toMs(row.expiresAt),
    createdAt: toMs(row.createdAt),
    emailSentCount: Number(row.emailSentCount ?? 1),
    lastEmailSentAt: toMs(row.lastEmailSentAt),
  }),
  AdminRecoveryCode: (row) => ({
    id: String(row.id),
    email: String(row.email),
    code: String(row.code),
    createdAt: toMs(row.createdAt),
    expiresAt: toMs(row.expiresAt),
  }),
};

/**
 * Builds the whole import file in FK-safe order. Project rows are inserted without their
 * theme and home-page links, which are applied with UPDATE statements at the end.
 */
export function buildImportStatements(rowsByTable: Partial<Record<TableName, Row[]>>): string[] {
  const statements: string[] = [];
  const projectLinks: string[] = [];

  for (const table of TABLE_ORDER) {
    const rows = rowsByTable[table] ?? [];
    for (const row of rows) {
      statements.push(insertStatement(table, MAPPERS[table](row)));
      if (table === "Project" && (row.currentThemeId || row.homePageId)) {
        projectLinks.push(
          `UPDATE "Project" SET "currentThemeId" = ${sqlLiteral(nullableText(row.currentThemeId))}, "homePageId" = ${sqlLiteral(nullableText(row.homePageId))} WHERE "id" = ${sqlLiteral(String(row.id))};`,
        );
      }
    }
  }

  return [...statements, ...projectLinks];
}
