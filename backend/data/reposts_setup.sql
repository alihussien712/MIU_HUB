-- Repost Feature Database Setup Script
-- Run this script to ensure the reposts table is properly configured

-- Create reposts table if it doesn't exist
CREATE TABLE IF NOT EXISTS reposts (
  id INT NOT NULL AUTO_INCREMENT,
  original_post_id INT NOT NULL,
  repost_post_id INT NOT NULL,
  reposted_by_user_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reposts_original_user (original_post_id, reposted_by_user_id),
  UNIQUE KEY uq_reposts_repost_post (repost_post_id),
  KEY idx_reposts_original_post (original_post_id),
  KEY idx_reposts_reposted_by (reposted_by_user_id),
  KEY idx_reposts_created_at (created_at),
  CONSTRAINT fk_reposts_original_post FOREIGN KEY (original_post_id) REFERENCES posts (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reposts_repost_post FOREIGN KEY (repost_post_id) REFERENCES posts (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reposts_reposted_by_user FOREIGN KEY (reposted_by_user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verify table structure
DESCRIBE reposts;

-- Check for any existing reposts
SELECT COUNT(*) as total_reposts FROM reposts;

-- Verify foreign key constraints
SELECT CONSTRAINT_NAME, TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_NAME = 'reposts' AND CONSTRAINT_NAME != 'PRIMARY';

-- Verify indexes
SHOW INDEX FROM reposts;

-- Sample query to test repost data retrieval
-- This query shows reposts with user and post information
SELECT 
    r.id,
    r.original_post_id,
    r.repost_post_id,
    r.reposted_by_user_id,
    u.display_name as reposted_by_name,
    p_original.title as original_post_title,
    p_repost.title as repost_post_title,
    r.created_at
FROM reposts r
LEFT JOIN users u ON r.reposted_by_user_id = u.id
LEFT JOIN posts p_original ON r.original_post_id = p_original.id
LEFT JOIN posts p_repost ON r.repost_post_id = p_repost.id
ORDER BY r.created_at DESC
LIMIT 10;
