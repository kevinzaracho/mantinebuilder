CREATE TABLE `AdminRecoveryCode` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `AdminRecoveryCode_email_idx` ON `AdminRecoveryCode` (`email`);--> statement-breakpoint
CREATE INDEX `AdminRecoveryCode_email_code_idx` ON `AdminRecoveryCode` (`email`,`code`);--> statement-breakpoint
CREATE INDEX `AdminRecoveryCode_expiresAt_idx` ON `AdminRecoveryCode` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `AdminRegisteredCode` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code` text NOT NULL,
	`expiresAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`emailSentCount` integer DEFAULT 1 NOT NULL,
	`lastEmailSentAt` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `AdminRegisteredCode_email_unique` ON `AdminRegisteredCode` (`email`);--> statement-breakpoint
CREATE INDEX `AdminRegisteredCode_email_code_idx` ON `AdminRegisteredCode` (`email`,`code`);--> statement-breakpoint
CREATE TABLE `AdminSession` (
	`id` text PRIMARY KEY NOT NULL,
	`tokenHash` text NOT NULL,
	`adminUserId` text NOT NULL,
	`userAgent` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL,
	FOREIGN KEY (`adminUserId`) REFERENCES `AdminUser`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `AdminSession_tokenHash_unique` ON `AdminSession` (`tokenHash`);--> statement-breakpoint
CREATE INDEX `AdminSession_adminUserId_idx` ON `AdminSession` (`adminUserId`);--> statement-breakpoint
CREATE INDEX `AdminSession_expiresAt_idx` ON `AdminSession` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `AdminUser` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`passwordHash` text NOT NULL,
	`passwordSalt` text,
	`passwordIterations` integer,
	`passwordAlgo` text DEFAULT 'pbkdf2c-hmac' NOT NULL,
	`emailVerified` integer DEFAULT false NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updatedAt` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `AdminUser_username_unique` ON `AdminUser` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `AdminUser_email_unique` ON `AdminUser` (`email`);--> statement-breakpoint
CREATE INDEX `AdminUser_email_idx` ON `AdminUser` (`email`);--> statement-breakpoint
CREATE TABLE `AiUsage` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`projectId` text,
	`feature` text NOT NULL,
	`inputTokens` integer DEFAULT 0 NOT NULL,
	`outputTokens` integer DEFAULT 0 NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `AiUsage_userId_createdAt_idx` ON `AiUsage` (`userId`,`createdAt`);--> statement-breakpoint
CREATE TABLE `DevEmail` (
	`id` text PRIMARY KEY NOT NULL,
	`to` text NOT NULL,
	`subject` text NOT NULL,
	`text` text NOT NULL,
	`html` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `DevEmail_to_createdAt_idx` ON `DevEmail` (`to`,`createdAt`);--> statement-breakpoint
CREATE INDEX `DevEmail_createdAt_idx` ON `DevEmail` (`createdAt`);--> statement-breakpoint
CREATE TABLE `EasySignIn` (
	`id` text PRIMARY KEY NOT NULL,
	`emails` text NOT NULL,
	`token` text NOT NULL,
	`ua` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `EasySignIn_token_unique` ON `EasySignIn` (`token`);--> statement-breakpoint
CREATE INDEX `EasySignIn_expiresAt_idx` ON `EasySignIn` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `ErrorLog` (
	`id` text PRIMARY KEY NOT NULL,
	`message` text NOT NULL,
	`stack` text,
	`source` text NOT NULL,
	`level` text DEFAULT 'error' NOT NULL,
	`context` text,
	`userId` text,
	`sessionId` text,
	`userAgent` text,
	`url` text,
	`fingerprint` text,
	`count` integer DEFAULT 1 NOT NULL,
	`lastSeenAt` integer,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ErrorLog_source_createdAt_idx` ON `ErrorLog` (`source`,`createdAt`);--> statement-breakpoint
CREATE INDEX `ErrorLog_level_createdAt_idx` ON `ErrorLog` (`level`,`createdAt`);--> statement-breakpoint
CREATE INDEX `ErrorLog_fingerprint_idx` ON `ErrorLog` (`fingerprint`);--> statement-breakpoint
CREATE INDEX `ErrorLog_userId_idx` ON `ErrorLog` (`userId`);--> statement-breakpoint
CREATE INDEX `ErrorLog_createdAt_idx` ON `ErrorLog` (`createdAt`);--> statement-breakpoint
CREATE TABLE `ExperienceReview` (
	`id` text PRIMARY KEY NOT NULL,
	`rating` text NOT NULL,
	`comment` text,
	`userId` text,
	`sessionId` text,
	`userAgent` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ExperienceReview_rating_idx` ON `ExperienceReview` (`rating`);--> statement-breakpoint
CREATE INDEX `ExperienceReview_userId_idx` ON `ExperienceReview` (`userId`);--> statement-breakpoint
CREATE INDEX `ExperienceReview_createdAt_idx` ON `ExperienceReview` (`createdAt`);--> statement-breakpoint
CREATE TABLE `Page` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`projectId` text NOT NULL,
	`nodesJson` text NOT NULL,
	`settings` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updatedAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deletedAt` integer,
	FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `Page_projectId_idx` ON `Page` (`projectId`);--> statement-breakpoint
CREATE INDEX `Page_deletedAt_idx` ON `Page` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `PageHistory` (
	`id` text PRIMARY KEY NOT NULL,
	`pageId` text NOT NULL,
	`userId` text,
	`nodesJson` text NOT NULL,
	`settings` text,
	`changeType` text NOT NULL,
	`description` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`pageId`) REFERENCES `Page`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `PageHistory_pageId_createdAt_idx` ON `PageHistory` (`pageId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `PageHistory_userId_idx` ON `PageHistory` (`userId`);--> statement-breakpoint
CREATE TABLE `PagePreview` (
	`id` text PRIMARY KEY NOT NULL,
	`nodesJson` text NOT NULL,
	`settings` text,
	`themeJson` text,
	`pageName` text NOT NULL,
	`sourcePageId` text,
	`sourceProjectId` text,
	`createdById` text,
	`expiresAt` integer,
	`isPublic` integer DEFAULT true NOT NULL,
	`viewCount` integer DEFAULT 0 NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`sourcePageId`) REFERENCES `Page`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`sourceProjectId`) REFERENCES `Project`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `PagePreview_sourcePageId_idx` ON `PagePreview` (`sourcePageId`);--> statement-breakpoint
CREATE INDEX `PagePreview_sourceProjectId_idx` ON `PagePreview` (`sourceProjectId`);--> statement-breakpoint
CREATE INDEX `PagePreview_createdById_idx` ON `PagePreview` (`createdById`);--> statement-breakpoint
CREATE INDEX `PagePreview_isPublic_expiresAt_idx` ON `PagePreview` (`isPublic`,`expiresAt`);--> statement-breakpoint
CREATE INDEX `PagePreview_createdAt_idx` ON `PagePreview` (`createdAt`);--> statement-breakpoint
CREATE TABLE `PendingEmailChange` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`newEmail` text NOT NULL,
	`code` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `PendingEmailChange_userId_unique` ON `PendingEmailChange` (`userId`);--> statement-breakpoint
CREATE INDEX `PendingEmailChange_userId_idx` ON `PendingEmailChange` (`userId`);--> statement-breakpoint
CREATE INDEX `PendingEmailChange_expiresAt_idx` ON `PendingEmailChange` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `Project` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`currentThemeId` text,
	`homePageId` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updatedAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deletedAt` integer,
	FOREIGN KEY (`currentThemeId`) REFERENCES `Theme`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`homePageId`) REFERENCES `Page`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `Project_updatedAt_idx` ON `Project` (`updatedAt`);--> statement-breakpoint
CREATE INDEX `Project_deletedAt_idx` ON `Project` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `ProjectInvitation` (
	`id` text PRIMARY KEY NOT NULL,
	`projectId` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`tokenHash` text NOT NULL,
	`invitedById` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL,
	`acceptedAt` integer,
	`revokedAt` integer,
	FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invitedById`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ProjectInvitation_tokenHash_unique` ON `ProjectInvitation` (`tokenHash`);--> statement-breakpoint
CREATE INDEX `ProjectInvitation_projectId_idx` ON `ProjectInvitation` (`projectId`);--> statement-breakpoint
CREATE INDEX `ProjectInvitation_email_idx` ON `ProjectInvitation` (`email`);--> statement-breakpoint
CREATE TABLE `ProjectUserMember` (
	`id` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`projectId` text NOT NULL,
	`role` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updatedAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deletedAt` integer,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ProjectUserMember_userId_projectId_key` ON `ProjectUserMember` (`userId`,`projectId`);--> statement-breakpoint
CREATE INDEX `ProjectUserMember_deletedAt_idx` ON `ProjectUserMember` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `RateLimitCounter` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`resetAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `RecoveryCode` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `RecoveryCode_email_idx` ON `RecoveryCode` (`email`);--> statement-breakpoint
CREATE INDEX `RecoveryCode_email_code_idx` ON `RecoveryCode` (`email`,`code`);--> statement-breakpoint
CREATE INDEX `RecoveryCode_expiresAt_idx` ON `RecoveryCode` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `RegisteredCode` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code` text NOT NULL,
	`expiresAt` integer NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`emailSentCount` integer DEFAULT 1 NOT NULL,
	`lastEmailSentAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`emailFailed` integer DEFAULT false NOT NULL,
	`resendBlocked` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `RegisteredCode_email_unique` ON `RegisteredCode` (`email`);--> statement-breakpoint
CREATE INDEX `RegisteredCode_email_code_idx` ON `RegisteredCode` (`email`,`code`);--> statement-breakpoint
CREATE TABLE `Session` (
	`id` text PRIMARY KEY NOT NULL,
	`tokenHash` text NOT NULL,
	`userId` text NOT NULL,
	`userAgent` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`expiresAt` integer NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `Session_tokenHash_unique` ON `Session` (`tokenHash`);--> statement-breakpoint
CREATE INDEX `Session_userId_idx` ON `Session` (`userId`);--> statement-breakpoint
CREATE INDEX `Session_expiresAt_idx` ON `Session` (`expiresAt`);--> statement-breakpoint
CREATE TABLE `Theme` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`projectId` text NOT NULL,
	`json` text NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updatedAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deletedAt` integer,
	FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `Theme_projectId_idx` ON `Theme` (`projectId`);--> statement-breakpoint
CREATE INDEX `Theme_deletedAt_idx` ON `Theme` (`deletedAt`);--> statement-breakpoint
CREATE TABLE `ThemeHistory` (
	`id` text PRIMARY KEY NOT NULL,
	`themeId` text NOT NULL,
	`userId` text,
	`json` text NOT NULL,
	`changeType` text NOT NULL,
	`description` text,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`themeId`) REFERENCES `Theme`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `ThemeHistory_themeId_createdAt_idx` ON `ThemeHistory` (`themeId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `ThemeHistory_userId_idx` ON `ThemeHistory` (`userId`);--> statement-breakpoint
CREATE TABLE `User` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`passwordHash` text NOT NULL,
	`passwordSalt` text,
	`passwordIterations` integer,
	`passwordAlgo` text DEFAULT 'pbkdf2c-hmac' NOT NULL,
	`avatarFilename` text,
	`locale` text DEFAULT 'en' NOT NULL,
	`plan` text DEFAULT 'free' NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updatedAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`deletedAt` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `User_username_unique` ON `User` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `User_email_unique` ON `User` (`email`);--> statement-breakpoint
CREATE INDEX `User_email_idx` ON `User` (`email`);--> statement-breakpoint
CREATE INDEX `User_deletedAt_idx` ON `User` (`deletedAt`);