CREATE TABLE `email_credentials` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`email` varchar(254) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_credentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_credentials_email_unique` UNIQUE(`email`),
	CONSTRAINT `email_credentials_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `email_sessions` (
	`session_hash` varchar(64) NOT NULL,
	`user_id` int NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_sessions_session_hash` PRIMARY KEY(`session_hash`)
);
--> statement-breakpoint
ALTER TABLE `email_credentials` ADD CONSTRAINT `email_credentials_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_sessions` ADD CONSTRAINT `email_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `email_sessions_user_id_idx` ON `email_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `email_sessions_expires_at_idx` ON `email_sessions` (`expires_at`);