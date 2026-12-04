CREATE TABLE `career_public_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`owner_id` int NOT NULL,
	`slug` varchar(48) NOT NULL,
	`snapshot_json` mediumtext NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `career_public_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `career_public_profiles_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `career_states` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`state_json` mediumtext NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `career_states_id` PRIMARY KEY(`id`),
	CONSTRAINT `career_states_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `career_public_profiles` ADD CONSTRAINT `career_public_profiles_owner_id_users_id_fk` FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `career_states` ADD CONSTRAINT `career_states_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `career_public_profiles_owner_idx` ON `career_public_profiles` (`owner_id`);