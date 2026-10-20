CREATE TABLE IF NOT EXISTS `logins` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`username` text,
	`password` text NOT NULL,
	`category` text NOT NULL,
	`notes` text,
	`password_changed_at` text NOT NULL,
	`is_favorite` integer DEFAULT false NOT NULL,
	`sort_order` real NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `logins_sort_idx` ON `logins` (`sort_order`);