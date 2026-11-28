# Reposts Feature - Quick Setup Guide

## Option 1: Automatic Setup (Recommended)

### Via Browser
1. Open your browser and navigate to:
   ```
   http://localhost/api/setup_reposts.php
   ```

2. You should see a JSON response:
   ```json
   {
     "success": true,
     "message": "Reposts table created successfully",
     "timestamp": "2025-12-14 14:59:00"
   }
   ```

3. The reposts table is now created and ready to use!

### Via Command Line
```bash
cd c:\xampp\htdocs\1234\123\MIU_HUB
php backend/setup_reposts.php
```

## Option 2: Manual Setup via phpMyAdmin

1. Open phpMyAdmin: `http://localhost/phpmyadmin`
2. Select the `miu_hub` database
3. Click the **SQL** tab
4. Copy and paste this SQL:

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

5. Click **Execute**

## Verify Table Creation

Run these queries to confirm the table was created:

```sql
-- Check table exists
SHOW TABLES LIKE 'reposts';

-- View table structure
DESCRIBE reposts;

-- View indexes
SHOW INDEX FROM reposts;
```

Expected output for `SHOW TABLES LIKE 'reposts'`:
```
| Tables_in_miu_hub (reposts) |
| reposts                     |
```

## Test the Feature

1. **Create a post** on the Home page
2. **Click the Repost button** on any post
3. **Verify the repost appears** in your feed with a banner showing "User reposted this"
4. **Check the database** - Query the reposts table:
   ```sql
   SELECT * FROM reposts ORDER BY created_at DESC LIMIT 5;
   ```

## Troubleshooting

### "Unknown table 'reposts'" Error
- Run the setup script (Option 1 or 2 above)
- Refresh the page after setup

### "Cannot add or update a child row" Error
- Verify the post exists before reposting
- Check that the user exists in the users table

### "Duplicate entry" Error
- You've already reposted this post
- Click the Repost button again to remove the repost

## Files Created for Setup

- `backend/setup_reposts.php` - Automatic setup script
- `backend/data/create_reposts_table.sql` - SQL table creation
- `backend/data/reposts_setup.sql` - Full setup with verification queries
- `REPOSTS_TABLE_SETUP.md` - Detailed setup instructions
- `REPOSTS_QUICK_SETUP.md` - This file

## Implementation Files

### Backend
- `backend/src/reposts.php` - API endpoints
- `backend/public/index.php` - Routes (updated)
- `backend/src/posts.php` - Post enrichment (updated)

### Frontend
- `frontend/src/pages/Home.jsx` - Home page with repost button
- `frontend/src/pages/Profile.jsx` - Profile page with repost button
- `frontend/src/components/RepostBanner.jsx` - Repost banner component

## Next Steps

1. ✅ Run setup script (Option 1 or 2)
2. ✅ Verify table creation
3. ✅ Test repost functionality
4. ✅ Deploy to production

---

**Status**: Ready to use
**Last Updated**: December 14, 2025
**Version**: 1.0
