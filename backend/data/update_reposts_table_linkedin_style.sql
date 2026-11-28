-- Update reposts table to LinkedIn-style (no repost_post_id)
-- This removes the repost_post_id column since we now show banners on original posts

-- First, drop any existing reposts table if it has the old structure
DROP TABLE IF EXISTS reposts;

-- Create new LinkedIn-style reposts table
CREATE TABLE reposts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    original_post_id INT NOT NULL,
    reposted_by_user_id INT NOT NULL,
    created_at INT NOT NULL,
    
    -- Foreign key constraints
    FOREIGN KEY (original_post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (reposted_by_user_id) REFERENCES users(id) ON DELETE CASCADE,
    
    -- Unique constraint to prevent duplicate reposts
    UNIQUE KEY unique_repost (original_post_id, reposted_by_user_id),
    
    -- Indexes for performance
    INDEX idx_original_post (original_post_id),
    INDEX idx_reposted_by_user (reposted_by_user_id),
    INDEX idx_created_at (created_at)
);

-- Add comment to explain LinkedIn-style behavior
ALTER TABLE reposts COMMENT = 'LinkedIn-style reposts - shows banner on original post instead of creating new post';
