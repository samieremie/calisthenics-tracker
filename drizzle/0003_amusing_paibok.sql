CREATE TABLE `enrollments` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text NOT NULL,
	`started_on` text NOT NULL,
	`training_weekdays` text NOT NULL,
	`next_program_day_id` text,
	`status` text NOT NULL,
	`ended_on` text,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`next_program_day_id`) REFERENCES `program_days`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `enrollments_one_active` ON `enrollments` (`status`) WHERE "enrollments"."status" = 'active';--> statement-breakpoint
CREATE TABLE `program_day_items` (
	`id` text PRIMARY KEY NOT NULL,
	`program_day_id` text NOT NULL,
	`position` integer NOT NULL,
	`slot_key` text NOT NULL,
	`exercise_id` text NOT NULL,
	`target_sets` integer NOT NULL,
	`target_min` integer NOT NULL,
	`target_max` integer NOT NULL,
	`target_load_kg` real,
	`rest_seconds` integer,
	`notes` text,
	FOREIGN KEY (`program_day_id`) REFERENCES `program_days`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `program_day_items_day` ON `program_day_items` (`program_day_id`);--> statement-breakpoint
CREATE TABLE `program_days` (
	`id` text PRIMARY KEY NOT NULL,
	`program_week_id` text NOT NULL,
	`position` integer NOT NULL,
	`title` text NOT NULL,
	FOREIGN KEY (`program_week_id`) REFERENCES `program_weeks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `program_days_week` ON `program_days` (`program_week_id`);--> statement-breakpoint
CREATE TABLE `program_weeks` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text NOT NULL,
	`week_number` integer NOT NULL,
	`is_deload` integer NOT NULL,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `program_weeks_program` ON `program_weeks` (`program_id`);--> statement-breakpoint
CREATE TABLE `programs` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`source` text NOT NULL,
	`created_at` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
ALTER TABLE `session_exercises` ADD `slot_key` text;--> statement-breakpoint
ALTER TABLE `session_exercises` ADD `target_sets` integer;--> statement-breakpoint
ALTER TABLE `session_exercises` ADD `target_min` integer;--> statement-breakpoint
ALTER TABLE `session_exercises` ADD `target_max` integer;--> statement-breakpoint
ALTER TABLE `session_exercises` ADD `target_load_kg` real;--> statement-breakpoint
ALTER TABLE `session_exercises` ADD `rest_seconds` integer;--> statement-breakpoint
ALTER TABLE `sessions` ADD `enrollment_id` text REFERENCES enrollments(id) ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE `sessions` ADD `program_day_id` text REFERENCES program_days(id) ON DELETE SET NULL;