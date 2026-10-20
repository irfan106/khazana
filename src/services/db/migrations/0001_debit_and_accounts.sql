CREATE TABLE IF NOT EXISTS `bank_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`bank` text NOT NULL,
	`nickname` text NOT NULL,
	`holder_name` text DEFAULT '' NOT NULL,
	`account_type` text NOT NULL,
	`account_number` text NOT NULL,
	`last4` text NOT NULL,
	`ifsc` text,
	`branch` text,
	`upi_id` text,
	`customer_id` text,
	`net_banking_id` text,
	`mpin` text,
	`upi_pin` text,
	`is_favorite` integer DEFAULT false NOT NULL,
	`sort_order` real NOT NULL,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `bank_accounts_sort_idx` ON `bank_accounts` (`sort_order`);--> statement-breakpoint
ALTER TABLE `cards` ADD `pin` text;--> statement-breakpoint
ALTER TABLE `cards` ADD `account_id` text;