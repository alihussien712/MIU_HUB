-- Create help_support_clicks table for tracking support button clicks on Help & Support posts
-- Multiple users can support each post (like Lost & Found claims)
CREATE TABLE IF NOT EXISTS help_support_clicks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    created_at INT NOT NULL,
    UNIQUE KEY unique_support (post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_post_id (post_id),
    INDEX idx_user_id (user_id),
    INDEX idx_created_at (created_at)
);
