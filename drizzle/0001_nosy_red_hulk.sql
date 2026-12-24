CREATE TABLE `weight_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`local_date` text NOT NULL,
	`weight_kg` real NOT NULL,
	`note` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weight_entries_local_date_unique` ON `weight_entries` (`local_date`);