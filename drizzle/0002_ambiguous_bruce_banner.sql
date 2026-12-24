CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`pattern` text NOT NULL,
	`tracking_type` text NOT NULL,
	`supports_load` integer NOT NULL,
	`instructions` text,
	`is_custom` integer NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE TABLE `session_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`notes` text,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `session_exercises_exercise` ON `session_exercises` (`exercise_id`);--> statement-breakpoint
CREATE INDEX `session_exercises_session` ON `session_exercises` (`session_id`);--> statement-breakpoint
CREATE TABLE `session_sets` (
	`id` text PRIMARY KEY NOT NULL,
	`session_exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`reps` integer,
	`duration_s` integer,
	`load_kg` real,
	`assist_label` text,
	`is_warmup` integer NOT NULL,
	`completed_at` text NOT NULL,
	FOREIGN KEY (`session_exercise_id`) REFERENCES `session_exercises`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_sets_session_exercise` ON `session_sets` (`session_exercise_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`local_date` text NOT NULL,
	`started_at` text NOT NULL,
	`ended_at` text,
	`status` text NOT NULL,
	`effort` integer,
	`notes` text
);
--> statement-breakpoint
CREATE INDEX `sessions_local_date_status` ON `sessions` (`local_date`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_one_in_progress` ON `sessions` (`status`) WHERE "sessions"."status" = 'in_progress';