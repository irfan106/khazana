CREATE TABLE IF NOT EXISTS `card_benefits` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`category` text NOT NULL,
	`merchant` text,
	`reward_rate` real,
	`description` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `card_benefits_card_idx` ON `card_benefits` (`card_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `card_milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`title` text NOT NULL,
	`target` integer NOT NULL,
	`spent` integer DEFAULT 0 NOT NULL,
	`period_start` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `card_milestones_card_idx` ON `card_milestones` (`card_id`);--> statement-breakpoint
ALTER TABLE `cards` ADD `renewal_month` integer;--> statement-breakpoint
ALTER TABLE `cards` ADD `helpline` text;