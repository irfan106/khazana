CREATE TABLE IF NOT EXISTS `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`relation` text NOT NULL,
	`color` text NOT NULL,
	`sort_order` real NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `bank_accounts` ADD `profile_id` text DEFAULT 'me' NOT NULL;--> statement-breakpoint
ALTER TABLE `cards` ADD `profile_id` text DEFAULT 'me' NOT NULL;--> statement-breakpoint
ALTER TABLE `documents` ADD `profile_id` text DEFAULT 'me' NOT NULL;--> statement-breakpoint
ALTER TABLE `logins` ADD `profile_id` text DEFAULT 'me' NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `profiles` (`id`, `name`, `relation`, `color`, `sort_order`, `created_at`, `updated_at`) VALUES ('me', 'Me', 'self', '#4F7CFF', 0, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `cards_profile_idx` ON `cards` (`profile_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `documents_profile_idx` ON `documents` (`profile_id`);
