# Reposts Table Setup Instructions

## Quick Setup - Using phpMyAdmin

1. **Open phpMyAdmin**
   - Go to `http://localhost/phpmyadmin`
   - Select your `miu_hub` database

2. **Run the SQL Script**
   - Click on the **SQL** tab
   - Copy and paste the SQL code below
   - Click **Execute**

## SQL Code to Run

```sql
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
```

## Verify Table Creation

After running the script, verify the table was created successfully:

```sql
-- Check table exists
SHOW TABLES LIKE 'reposts';

-- View table structure
DESCRIBE reposts;

-- View indexes
SHOW INDEX FROM reposts;

-- View foreign keys
SELECT CONSTRAINT_NAME, TABLE_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_NAME = 'reposts' AND CONSTRAINT_NAME != 'PRIMARY';
```

## Table Structure

| Column | Type | Key | Notes |
|--------|------|-----|-------|
| id | INT | PRIMARY | Auto-increment |
| original_post_id | INT | FOREIGN | References posts(id) |
| repost_post_id | INT | FOREIGN, UNIQUE | References posts(id) |
| reposted_by_user_id | INT | FOREIGN | References users(id) |
| created_at | TIMESTAMP | INDEX | Default CURRENT_TIMESTAMP |

## Constraints

- **Unique**: (original_post_id, reposted_by_user_id) - Prevents duplicate reposts from same user
- **Unique**: repost_post_id - One repost per post
- **Foreign Keys**: All with CASCADE delete for data integrity

## Troubleshooting

**Error: "Unknown table 'reposts'"**
- The table hasn't been created yet
- Run the SQL script above

**Error: "Duplicate entry"**
- A repost already exists for this user/post combination
- Check the unique constraint

**Error: "Cannot add or update a child row"**
- The referenced post or user doesn't exist
- Verify the original_post_id and reposted_by_user_id exist in their respective tables

## Files Related to Reposts

- `backend/src/reposts.php` - API functions
- `backend/public/index.php` - Routes
- `backend/src/posts.php` - Post enrichment
- `frontend/src/pages/Home.jsx` - Home page UI
- `frontend/src/pages/Profile.jsx` - Profile page UI
- `frontend/src/components/RepostBanner.jsx` - Repost banner component

## Next Steps

After creating the table:
1. Test the repost functionality in the application
2. Create a post
3. Repost it from Home page
4. Verify it appears with the repost banner
5. Check the reposts table for the new record

---

**Status**: Ready to deploy
**Last Updated**: December 14, 2025
