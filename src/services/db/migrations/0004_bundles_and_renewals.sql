CREATE TABLE IF NOT EXISTS `document_bundle_items` (
	`bundle_id` text NOT NULL,
	`document_id` text NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`bundle_id`, `document_id`)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `document_bundle_items_doc_idx` ON `document_bundle_items` (`document_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `document_bundles` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`preset_id` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `renewal_checks` (
	`document_id` text NOT NULL,
	`item_id` text NOT NULL,
	`done_at` text NOT NULL,
	PRIMARY KEY(`document_id`, `item_id`)
);
