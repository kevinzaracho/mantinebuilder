CREATE TABLE `ProWaitlist` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`userId` text,
	`source` text DEFAULT 'unknown' NOT NULL,
	`createdAt` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ProWaitlist_email_unique` ON `ProWaitlist` (`email`);--> statement-breakpoint
CREATE INDEX `ProWaitlist_createdAt_idx` ON `ProWaitlist` (`createdAt`);--> statement-breakpoint
CREATE INDEX `ProWaitlist_userId_idx` ON `ProWaitlist` (`userId`);