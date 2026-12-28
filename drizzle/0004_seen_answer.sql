CREATE TABLE `seen_answer` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`tmdb_id` integer NOT NULL,
	`answer` text NOT NULL,
	`added_title` integer DEFAULT false NOT NULL,
	`answered_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `seen_answer_kind_tmdb_id_unique` ON `seen_answer` (`kind`,`tmdb_id`);