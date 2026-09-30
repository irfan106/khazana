CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`issuer` text NOT NULL,
	`network` text NOT NULL,
	`kind` text NOT NULL,
	`holder_name` text DEFAULT '' NOT NULL,
	`pan` text NOT NULL,
	`last4` text NOT NULL,
	`exp_month` integer NOT NULL,
	`exp_year` integer NOT NULL,
	`cvv` text,
	`currency` text DEFAULT 'INR' NOT NULL,
	`credit_limit` integer,
	`outstanding` integer,
	`statement_day` integer,
	`due_day` integer,
	`theme_id` text NOT NULL,
	`is_frozen` integer DEFAULT false NOT NULL,
	`is_favorite` integer DEFAULT false NOT NULL,
	`sort_order` real NOT NULL,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE INDEX `cards_sort_idx` ON `cards` (`sort_order`);--> statement-breakpoint
CREATE TABLE `document_files` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`role` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`position` integer NOT NULL,
	`has_thumbnail` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `document_files_doc_idx` ON `document_files` (`document_id`,`position`);--> statement-breakpoint
CREATE TABLE `documents` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`number` text,
	`holder_name` text,
	`issued_on` text,
	`expires_on` text,
	`issuer` text,
	`fields` text DEFAULT '{}' NOT NULL,
	`is_favorite` integer DEFAULT false NOT NULL,
	`sort_order` real NOT NULL,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE INDEX `documents_sort_idx` ON `documents` (`sort_order`);--> statement-breakpoint
CREATE INDEX `documents_expiry_idx` ON `documents` (`expires_on`);--> statement-breakpoint
CREATE TABLE `reminders` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`kind` text NOT NULL,
	`lead_days` integer NOT NULL,
	`fire_at` text NOT NULL,
	`repeat` text DEFAULT 'none' NOT NULL,
	`notification_id` text,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `reminders_entity_idx` ON `reminders` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `reminders_fire_idx` ON `reminders` (`fire_at`);--> statement-breakpoint
CREATE TABLE `entity_tags` (
	`tag_id` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	PRIMARY KEY(`tag_id`, `entity_type`, `entity_id`),
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `entity_tags_entity_idx` ON `entity_tags` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`color` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tags_name_unique` ON `tags` (`name`);