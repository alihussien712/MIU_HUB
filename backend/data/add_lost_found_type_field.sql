-- Add lost_found_type field to posts table for better Lost & Found detection
-- This will allow distinguishing between "lost" and "found" items within the lost_found category

ALTER TABLE `posts` ADD COLUMN `lost_found_type` ENUM('lost', 'found') NULL DEFAULT NULL AFTER `category`;

-- Add index for better query performance on lost_found_type
ALTER TABLE `posts` ADD INDEX `idx_lost_found_type` (`lost_found_type`);

-- Update existing lost_found posts to default to 'lost' for backward compatibility
UPDATE `posts` SET `lost_found_type` = 'lost' WHERE `category` = 'lost_found' AND `lost_found_type` IS NULL;

-- Add constraint to ensure lost_found_type is only set when category is 'lost_found'
-- Note: This is handled at application level for flexibility
