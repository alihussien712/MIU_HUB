-- MIU HUB Admin Panel Database Schema Update
-- This script adds the necessary tables and columns for the admin panel functionality

-- Add missing columns to users table for account suspension
ALTER TABLE `users` 
ADD COLUMN IF NOT EXISTS `account_status` ENUM('active', 'suspended') DEFAULT 'active' AFTER `role`,
ADD COLUMN IF NOT EXISTS `suspended_at` DATETIME NULL AFTER `account_status`,
ADD COLUMN IF NOT EXISTS `suspension_reason` VARCHAR(255) NULL AFTER `suspended_at`;

-- Update role column to be ENUM with proper values
ALTER TABLE `users` 
MODIFY COLUMN `role` ENUM('user', 'moderator', 'superadmin') DEFAULT 'user';

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS `idx_account_status` ON `users` (`account_status`);
CREATE INDEX IF NOT EXISTS `idx_role` ON `users` (`role`);

-- Create admin_user_actions table for audit logging
CREATE TABLE IF NOT EXISTS `admin_user_actions` (
    `id` INT NOT NULL PRIMARY KEY AUTO_INCREMENT,
    `admin_id` INT NOT NULL,
    `user_id` INT NOT NULL,
    `action` ENUM('suspend', 'reinstate', 'role_change', 'delete') NOT NULL,
    `reason` TEXT NULL,
    `old_role` ENUM('user', 'moderator', 'superadmin') NULL,
    `new_role` ENUM('user', 'moderator', 'superadmin') NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
    INDEX `idx_admin_id` (`admin_id`),
    INDEX `idx_user_id` (`user_id`),
    INDEX `idx_action` (`action`),
    INDEX `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add username column if it doesn't exist (required by specifications)
ALTER TABLE `users` 
ADD COLUMN IF NOT EXISTS `username` VARCHAR(50) UNIQUE NULL AFTER `display_name`;

-- Add index for username
CREATE UNIQUE INDEX IF NOT EXISTS `idx_username` ON `users` (`username`);

-- Update existing users to have default usernames if null
UPDATE `users` SET `username` = CONCAT('user', id) WHERE `username` IS NULL;

-- Insert a default superadmin if no superadmin exists (only for initial setup)
INSERT IGNORE INTO `users` (
    `email`, 
    `display_name`, 
    `username`, 
    `password_hash`, 
    `role`, 
    `account_status`,
    `created_at`,
    `email_verified`,
    `is_online`
) VALUES (
    -- Default superadmin should be created manually through application
    -- Remove hardcoded credentials for security
    -- Use the application registration/login system to create admin accounts
);
