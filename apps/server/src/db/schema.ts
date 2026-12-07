import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { PageNode, PageSettings } from "@shared/schemas/pages";

/**
 * D1 (SQLite) schema. Table and column names mirror the former Prisma schema so a
 * Postgres data export stays simple. Dates are epoch milliseconds (`timestamp_ms`).
 */

const nowMs = sql`(unixepoch() * 1000)`;

const createdAtColumn = () =>
  integer("createdAt", { mode: "timestamp_ms" }).notNull().default(nowMs);

const updatedAtColumn = () =>
  integer("updatedAt", { mode: "timestamp_ms" }).notNull().default(nowMs);

const deletedAtColumn = () => integer("deletedAt", { mode: "timestamp_ms" });

// ─── Accounts ───────────────────────────────────────────────────

export const user = sqliteTable(
  "User",
  {
    id: text("id").primaryKey(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    /** Base64url HMAC-SHA256(PASSWORD_PEPPER, derived key), or a bcrypt hash for legacy rows. */
    passwordHash: text("passwordHash").notNull(),
    passwordSalt: text("passwordSalt"),
    passwordIterations: integer("passwordIterations"),
    /** "pbkdf2c-hmac" for accounts created by this API, "bcrypt-legacy" for imported ones. */
    passwordAlgo: text("passwordAlgo").notNull().default("pbkdf2c-hmac"),
    avatarFilename: text("avatarFilename"),
    locale: text("locale").notNull().default("en"),
    plan: text("plan").notNull().default("free"),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
    deletedAt: deletedAtColumn(),
  },
  (table) => [
    index("User_email_idx").on(table.email),
    index("User_deletedAt_idx").on(table.deletedAt),
  ],
);

export const session = sqliteTable(
  "Session",
  {
    id: text("id").primaryKey(),
    /** Base64url SHA-256 of the cookie token. The raw token is never stored. */
    tokenHash: text("tokenHash").notNull().unique(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    userAgent: text("userAgent"),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("Session_userId_idx").on(table.userId),
    index("Session_expiresAt_idx").on(table.expiresAt),
  ],
);

export const easySignIn = sqliteTable(
  "EasySignIn",
  {
    id: text("id").primaryKey(),
    emails: text("emails", { mode: "json" }).$type<string[]>().notNull(),
    token: text("token").notNull().unique(),
    ua: text("ua").notNull(),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("EasySignIn_expiresAt_idx").on(table.expiresAt)],
);

export const registeredCode = sqliteTable(
  "RegisteredCode",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    code: text("code").notNull(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAtColumn(),
    emailSentCount: integer("emailSentCount").notNull().default(1),
    lastEmailSentAt: integer("lastEmailSentAt", { mode: "timestamp_ms" }).notNull().default(nowMs),
    emailFailed: integer("emailFailed", { mode: "boolean" }).notNull().default(false),
    resendBlocked: integer("resendBlocked", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [index("RegisteredCode_email_code_idx").on(table.email, table.code)],
);

export const recoveryCode = sqliteTable(
  "RecoveryCode",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    code: text("code").notNull(),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("RecoveryCode_email_idx").on(table.email),
    index("RecoveryCode_email_code_idx").on(table.email, table.code),
    index("RecoveryCode_expiresAt_idx").on(table.expiresAt),
  ],
);

export const pendingEmailChange = sqliteTable(
  "PendingEmailChange",
  {
    id: text("id").primaryKey(),
    userId: text("userId").notNull().unique(),
    newEmail: text("newEmail").notNull(),
    code: text("code").notNull(),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("PendingEmailChange_userId_idx").on(table.userId),
    index("PendingEmailChange_expiresAt_idx").on(table.expiresAt),
  ],
);

// ─── Projects, themes, pages ────────────────────────────────────

export const project = sqliteTable(
  "Project",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    currentThemeId: text("currentThemeId").references((): AnySQLiteColumn => theme.id, {
      onDelete: "set null",
    }),
    homePageId: text("homePageId").references((): AnySQLiteColumn => page.id, {
      onDelete: "set null",
    }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
    deletedAt: deletedAtColumn(),
  },
  (table) => [
    index("Project_updatedAt_idx").on(table.updatedAt),
    index("Project_deletedAt_idx").on(table.deletedAt),
  ],
);

export const projectUserMember = sqliteTable(
  "ProjectUserMember",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: text("projectId")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    /** "owner" | "editor" | "viewer" */
    role: text("role").notNull(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
    deletedAt: deletedAtColumn(),
  },
  (table) => [
    uniqueIndex("ProjectUserMember_userId_projectId_key").on(table.userId, table.projectId),
    index("ProjectUserMember_deletedAt_idx").on(table.deletedAt),
  ],
);

export const projectInvitation = sqliteTable(
  "ProjectInvitation",
  {
    id: text("id").primaryKey(),
    projectId: text("projectId")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role").notNull(),
    tokenHash: text("tokenHash").notNull().unique(),
    invitedById: text("invitedById").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
    acceptedAt: integer("acceptedAt", { mode: "timestamp_ms" }),
    revokedAt: integer("revokedAt", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("ProjectInvitation_projectId_idx").on(table.projectId),
    index("ProjectInvitation_email_idx").on(table.email),
  ],
);

export const theme = sqliteTable(
  "Theme",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    projectId: text("projectId")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    json: text("json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
    deletedAt: deletedAtColumn(),
  },
  (table) => [
    index("Theme_projectId_idx").on(table.projectId),
    index("Theme_deletedAt_idx").on(table.deletedAt),
  ],
);

export const page = sqliteTable(
  "Page",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    projectId: text("projectId")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    nodesJson: text("nodesJson", { mode: "json" }).$type<PageNode[]>().notNull(),
    settings: text("settings", { mode: "json" }).$type<PageSettings>(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
    deletedAt: deletedAtColumn(),
  },
  (table) => [
    index("Page_projectId_idx").on(table.projectId),
    index("Page_deletedAt_idx").on(table.deletedAt),
  ],
);

export const pageHistory = sqliteTable(
  "PageHistory",
  {
    id: text("id").primaryKey(),
    pageId: text("pageId")
      .notNull()
      .references(() => page.id, { onDelete: "cascade" }),
    userId: text("userId").references(() => user.id, { onDelete: "set null" }),
    nodesJson: text("nodesJson", { mode: "json" }).$type<PageNode[]>().notNull(),
    settings: text("settings", { mode: "json" }).$type<PageSettings>(),
    changeType: text("changeType").notNull(),
    description: text("description"),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("PageHistory_pageId_createdAt_idx").on(table.pageId, table.createdAt),
    index("PageHistory_userId_idx").on(table.userId),
  ],
);

export const themeHistory = sqliteTable(
  "ThemeHistory",
  {
    id: text("id").primaryKey(),
    themeId: text("themeId")
      .notNull()
      .references(() => theme.id, { onDelete: "cascade" }),
    userId: text("userId").references(() => user.id, { onDelete: "set null" }),
    json: text("json", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    changeType: text("changeType").notNull(),
    description: text("description"),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("ThemeHistory_themeId_createdAt_idx").on(table.themeId, table.createdAt),
    index("ThemeHistory_userId_idx").on(table.userId),
  ],
);

export const pagePreview = sqliteTable(
  "PagePreview",
  {
    id: text("id").primaryKey(),
    nodesJson: text("nodesJson", { mode: "json" }).$type<PageNode[]>().notNull(),
    settings: text("settings", { mode: "json" }).$type<PageSettings>(),
    themeJson: text("themeJson", { mode: "json" }).$type<Record<string, unknown>>(),
    pageName: text("pageName").notNull(),
    sourcePageId: text("sourcePageId").references(() => page.id, { onDelete: "set null" }),
    sourceProjectId: text("sourceProjectId").references(() => project.id, { onDelete: "set null" }),
    createdById: text("createdById").references(() => user.id, { onDelete: "set null" }),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }),
    isPublic: integer("isPublic", { mode: "boolean" }).notNull().default(true),
    viewCount: integer("viewCount").notNull().default(0),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("PagePreview_sourcePageId_idx").on(table.sourcePageId),
    index("PagePreview_sourceProjectId_idx").on(table.sourceProjectId),
    index("PagePreview_createdById_idx").on(table.createdById),
    index("PagePreview_isPublic_expiresAt_idx").on(table.isPublic, table.expiresAt),
    index("PagePreview_createdAt_idx").on(table.createdAt),
  ],
);

// ─── Telemetry ──────────────────────────────────────────────────

export const errorLog = sqliteTable(
  "ErrorLog",
  {
    id: text("id").primaryKey(),
    message: text("message").notNull(),
    stack: text("stack"),
    source: text("source").notNull(),
    level: text("level").notNull().default("error"),
    context: text("context", { mode: "json" }).$type<Record<string, unknown>>(),
    userId: text("userId"),
    sessionId: text("sessionId"),
    userAgent: text("userAgent"),
    url: text("url"),
    fingerprint: text("fingerprint"),
    /** Occurrences folded into this row (see fingerprint dedupe). */
    count: integer("count").notNull().default(1),
    lastSeenAt: integer("lastSeenAt", { mode: "timestamp_ms" }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("ErrorLog_source_createdAt_idx").on(table.source, table.createdAt),
    index("ErrorLog_level_createdAt_idx").on(table.level, table.createdAt),
    index("ErrorLog_fingerprint_idx").on(table.fingerprint),
    index("ErrorLog_userId_idx").on(table.userId),
    index("ErrorLog_createdAt_idx").on(table.createdAt),
  ],
);

export const experienceReview = sqliteTable(
  "ExperienceReview",
  {
    id: text("id").primaryKey(),
    rating: text("rating").notNull(),
    comment: text("comment"),
    userId: text("userId"),
    sessionId: text("sessionId"),
    userAgent: text("userAgent"),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("ExperienceReview_rating_idx").on(table.rating),
    index("ExperienceReview_userId_idx").on(table.userId),
    index("ExperienceReview_createdAt_idx").on(table.createdAt),
  ],
);

export const aiUsage = sqliteTable(
  "AiUsage",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: text("projectId").references(() => project.id, { onDelete: "set null" }),
    feature: text("feature").notNull(),
    inputTokens: integer("inputTokens").notNull().default(0),
    outputTokens: integer("outputTokens").notNull().default(0),
    createdAt: createdAtColumn(),
  },
  (table) => [index("AiUsage_userId_createdAt_idx").on(table.userId, table.createdAt)],
);

/**
 * Emails that asked for the Pro plan before it had a checkout (routes/plans/waitlist.ts). One row
 * per email (lowercase). `userId` is set when the person was signed in; `source` names the screen
 * that offered the waitlist (pricing, upgrade dialog...).
 */
export const proWaitlist = sqliteTable(
  "ProWaitlist",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    userId: text("userId").references(() => user.id, { onDelete: "set null" }),
    source: text("source").notNull().default("unknown"),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("ProWaitlist_createdAt_idx").on(table.createdAt),
    index("ProWaitlist_userId_idx").on(table.userId),
  ],
);

/** Outgoing mail captured when Mailgun is not used (see lib/email.ts). */
export const devEmail = sqliteTable(
  "DevEmail",
  {
    id: text("id").primaryKey(),
    to: text("to").notNull(),
    subject: text("subject").notNull(),
    text: text("text").notNull(),
    html: text("html").notNull(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("DevEmail_to_createdAt_idx").on(table.to, table.createdAt),
    index("DevEmail_createdAt_idx").on(table.createdAt),
  ],
);

/**
 * Fixed-window counters for rate limits longer than the 10/60 s Rate Limiting binding
 * periods (password recovery: 15 min, sign-up: 1 h). Not in the original spec's table list;
 * added because the binding cannot express those windows.
 */
export const rateLimitCounter = sqliteTable("RateLimitCounter", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: integer("resetAt", { mode: "timestamp_ms" }).notNull(),
});

// ─── Admin ──────────────────────────────────────────────────────

export const adminUser = sqliteTable(
  "AdminUser",
  {
    id: text("id").primaryKey(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    passwordHash: text("passwordHash").notNull(),
    passwordSalt: text("passwordSalt"),
    passwordIterations: integer("passwordIterations"),
    passwordAlgo: text("passwordAlgo").notNull().default("pbkdf2c-hmac"),
    emailVerified: integer("emailVerified", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [index("AdminUser_email_idx").on(table.email)],
);

export const adminSession = sqliteTable(
  "AdminSession",
  {
    id: text("id").primaryKey(),
    tokenHash: text("tokenHash").notNull().unique(),
    adminUserId: text("adminUserId")
      .notNull()
      .references(() => adminUser.id, { onDelete: "cascade" }),
    userAgent: text("userAgent"),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("AdminSession_adminUserId_idx").on(table.adminUserId),
    index("AdminSession_expiresAt_idx").on(table.expiresAt),
  ],
);

export const adminRegisteredCode = sqliteTable(
  "AdminRegisteredCode",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull().unique(),
    code: text("code").notNull(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAtColumn(),
    emailSentCount: integer("emailSentCount").notNull().default(1),
    lastEmailSentAt: integer("lastEmailSentAt", { mode: "timestamp_ms" }).notNull().default(nowMs),
  },
  (table) => [index("AdminRegisteredCode_email_code_idx").on(table.email, table.code)],
);

export const adminRecoveryCode = sqliteTable(
  "AdminRecoveryCode",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    code: text("code").notNull(),
    createdAt: createdAtColumn(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("AdminRecoveryCode_email_idx").on(table.email),
    index("AdminRecoveryCode_email_code_idx").on(table.email, table.code),
    index("AdminRecoveryCode_expiresAt_idx").on(table.expiresAt),
  ],
);

export type User = typeof user.$inferSelect;
export type Session = typeof session.$inferSelect;
export type Project = typeof project.$inferSelect;
export type Theme = typeof theme.$inferSelect;
export type Page = typeof page.$inferSelect;
export type AdminUser = typeof adminUser.$inferSelect;
