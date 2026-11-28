/*SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
START TRANSACTION;
SET time_zone = '+03:00';
/*!40101 SET NAMES utf8mb4 */;
/*!40101 SET collation_connection = utf8mb4_unicode_ci */;
SET FOREIGN_KEY_CHECKS = 0;

-- --------------------------------------------------------
-- Table `users`
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`email` TEXT,
`display_name` TEXT,
`password_hash` TEXT,
`created_at` INT,
`role` TEXT,
`email_verified` INT,
`verification_token` TEXT,
`is_online` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `users` VALUES (12, 'ali2303420@miuegypt.edu.eg', 'Ali Hussien', '$2y$10$np0Gh2VX58d.i2CfK5eQPOBUo7QPs8NdokFyJCLCsW7mlNcmDpASW', 1759497726, 'admin', 1, NULL, 1);
INSERT INTO `users` VALUES (13, 'Hana@miuegypt.edu.eg', 'Hana Mohamed', '$2y$10$wqpMiJwmpHOnWmpasZouKOPYpFA7yv8lkD05fP6VUPhXK4yGyryFi', 1759497726, 'user', 1, NULL, 1);
INSERT INTO `users` VALUES (14, 'sara@miuegypt.edu.eg', 'Sara Hassan', '$2y$10$4D7I9kxpejgJsY8vHkANeeXRMgqSUcPFoCCqosUTo4k5wreVPIXqq', 1759497726, 'user', 1, NULL, 0);
*/
-- --------------------------------------------------------
-- Table `posts`
DROP TABLE IF EXISTS `posts`;
CREATE TABLE `posts` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`title` TEXT,
`description` TEXT,
`category` TEXT,
`location` TEXT,
`images` TEXT,
`author_id` INT,
`author_name` TEXT,
`status` TEXT,
`created_at` INT,
`likes_count` INT,
`comments_count` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*INSERT INTO `posts` VALUES (15, 'Lost Student ID Card', 'Lost my student ID card near the library. Name: Ahmed Mohamed.', 'lost_found', 'Library Area', '[]', 1, 'Ahmed Mohamed', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (16, 'Calculus Textbook for Sale', 'Stewart Calculus 8th Edition in excellent condition. Price: 800 EGP', 'exchange', 'Building A', '[]', 2, 'Sarah Hassan', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (17, 'Blood Donation Drive - Engineering Club', 'Join us for our monthly blood donation drive this Friday at 10 AM in the main hall.', 'announcement', 'Main Hall', '[]', 3, 'Engineering Club', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (18, 'Need Ride to New Cairo', 'Looking for a ride to New Cairo after classes today (around 4 PM).', 'help', 'MIU Campus', '[]', 1, 'Omar Ali', 'open', 1759497726, 0, 0);
INSERT INTO `posts` VALUES (19, 'iqos pen', 'dark green iqos pen ', 'lost_found', 'behind la fraise', '[]', 12, 'Ali Hussien', 'open', 1759505193, 0, 0);
*/
-- --------------------------------------------------------
-- Table `messages`
DROP TABLE IF EXISTS `messages`;
CREATE TABLE `messages` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`from_user` INT,
`to_user` INT,
`content` TEXT,
`created_at` INT,
`group_id` INT,
`is_read` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `follows`
DROP TABLE IF EXISTS `follows`;
CREATE TABLE `follows` (
  `follower_id` INT NOT NULL,
  `followed_id` INT NOT NULL,
  PRIMARY KEY (`follower_id`, `followed_id`),
  KEY `followed_id` (`followed_id`),
  CONSTRAINT `follows_ibfk_1` FOREIGN KEY (`follower_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `follows_ibfk_2` FOREIGN KEY (`followed_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `refresh_tokens`
DROP TABLE IF EXISTS `refresh_tokens`;
CREATE TABLE `refresh_tokens` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`user_id` INT,
`token` TEXT,
`expires_at` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `password_resets`
DROP TABLE IF EXISTS `password_resets`;
CREATE TABLE `password_resets` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`user_id` INT,
`token` TEXT,
`expires_at` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- --------------------------------------------------------
-- Table `comments`
DROP TABLE IF EXISTS `comments`;
CREATE TABLE `comments` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`post_id` INT,
`user_id` INT,
`content` TEXT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `likes`
DROP TABLE IF EXISTS `likes`;
CREATE TABLE `likes` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`post_id` INT,
`user_id` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `tags`
DROP TABLE IF EXISTS `tags`;
CREATE TABLE `tags` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`name` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `post_tags`
DROP TABLE IF EXISTS `post_tags`;
CREATE TABLE `post_tags` (
  `post_id` INT NOT NULL,
  `tag_id` INT NOT NULL,
  PRIMARY KEY (`post_id`, `tag_id`),
  KEY `tag_id` (`tag_id`),
  CONSTRAINT `post_tags_ibfk_1` FOREIGN KEY (`post_id`) REFERENCES `posts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `post_tags_ibfk_2` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `reports`
DROP TABLE IF EXISTS `reports`;
CREATE TABLE `reports` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`post_id` INT,
`reporter_id` INT,
`reason` TEXT,
`status` TEXT,
`reviewed_by` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `notifications`
DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`user_id` INT,
`type` TEXT,
`content` TEXT,
`link` TEXT,
`is_read` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `groups`
DROP TABLE IF EXISTS `groups`;
CREATE TABLE `groups` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`name` TEXT,
`description` TEXT,
`avatar` TEXT,
`creator_id` INT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `group_members`
DROP TABLE IF EXISTS `group_members`;
CREATE TABLE `group_members` (
  `group_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `joined_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`group_id`, `user_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `group_members_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `group_members_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `message_reactions`
DROP TABLE IF EXISTS `message_reactions`;
CREATE TABLE `message_reactions` (
`id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
`message_id` INT,
`user_id` INT,
`reaction` TEXT,
`created_at` INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table `typing_indicators`
DROP TABLE IF EXISTS `typing_indicators`;
CREATE TABLE `typing_indicators` (
  `user_id` INT NOT NULL,
  `conversation_id` VARCHAR(255) NOT NULL,
  `is_typing` TINYINT(1) DEFAULT 1,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`, `conversation_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
);
-- Add likes table
CREATE TABLE IF NOT EXISTS `likes` (
  `id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
  `post_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `unique_like` (`post_id`, `user_id`),
  CONSTRAINT `fk_like_post` FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_like_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add shared_posts table
CREATE TABLE IF NOT EXISTS `shared_posts` (
  `id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
  `original_post_id` INT NOT NULL,
  `shared_by_user_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `caption` TEXT,
  CONSTRAINT `fk_original_post` FOREIGN KEY (`original_post_id`) REFERENCES `posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_shared_by_user` FOREIGN KEY (`shared_by_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key to comments table if not exists
ALTER TABLE `comments`
ADD CONSTRAINT `fk_comment_post` FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON DELETE CASCADE,
ADD CONSTRAINT `fk_comment_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE;

-- Add trigger to update likes_count in posts table
DELIMITER //
CREATE TRIGGER after_like_insert
AFTER INSERT ON `likes`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `likes_count` = COALESCE(`likes_count`, 0) + 1 
    WHERE `id` = NEW.post_id;
END//

CREATE TRIGGER after_like_delete
AFTER DELETE ON `likes`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `likes_count` = GREATEST(0, COALESCE(`likes_count`, 1) - 1) 
    WHERE `id` = OLD.post_id;
END//

-- Add trigger to update comments_count in posts table
CREATE TRIGGER after_comment_insert
AFTER INSERT ON `comments`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `comments_count` = COALESCE(`comments_count`, 0) + 1 
    WHERE `id` = NEW.post_id;
END//

CREATE TRIGGER after_comment_delete
AFTER DELETE ON `comments`
FOR EACH ROW
BEGIN
    UPDATE `posts` 
    SET `comments_count` = GREATEST(0, COALESCE(`comments_count`, 1) - 1) 
    WHERE `id` = OLD.post_id;
END//

-- Add trigger for shared posts
CREATE TRIGGER after_share_insert
AFTER INSERT ON `shared_posts`
FOR EACH ROW
BEGIN
    -- You might want to handle shared post counts differently
    -- This is a placeholder for any additional logic needed
END//

DELIMITER ;
-- Add indexes for better performance on likes table
ALTER TABLE `likes` ADD INDEX `idx_post` (`post_id`);
ALTER TABLE `likes` ADD INDEX `idx_user` (`user_id`);
ALTER TABLE `likes` ADD UNIQUE KEY `unique_like` (`post_id`, `user_id`);
-- Add missing columns to users table
ALTER TABLE `users` ADD COLUMN `avatar` TEXT NULL AFTER `is_online`;
ALTER TABLE `users` ADD COLUMN `bio` TEXT NULL AFTER `avatar`;
ALTER TABLE `users` ADD COLUMN `major` TEXT NULL AFTER `bio`;
ALTER TABLE `users` ADD COLUMN `year` TEXT NULL AFTER `major`;
ALTER TABLE `users` ADD COLUMN `campus` TEXT NULL AFTER `year`;
ALTER TABLE `users` ADD COLUMN `reputation` INT DEFAULT 0 AFTER `campus`;
ALTER TABLE `users` ADD COLUMN `last_seen` INT NULL AFTER `reputation`;



SET FOREIGN_KEY_CHECKS = 1;

COMMIT;*/