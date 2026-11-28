-- Create reposts table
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
