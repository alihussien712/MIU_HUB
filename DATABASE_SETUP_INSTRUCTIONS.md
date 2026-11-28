# Database Setup Instructions

## What Needs to Be Done

The Admin Event Sharing feature requires **one new database table** to be created: `admin_shared_events`

This table stores all admin-created events that appear in the Home Page Events Card.

---

## Quick Setup (Copy & Paste)

### Option 1: Using phpMyAdmin

1. Open phpMyAdmin in your browser
2. Select your `miu_hub` database
3. Click the "SQL" tab
4. Copy and paste the SQL script below
5. Click "Go" or "Execute"

### Option 2: Using MySQL Command Line

1. Open MySQL command line
2. Connect to your database: `USE miu_hub;`
3. Copy and paste the SQL script below
4. Press Enter

---

## SQL Script to Execute

```sql
CREATE TABLE IF NOT EXISTS `admin_shared_events` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `event_date` BIGINT NOT NULL,
  `location` VARCHAR(255),
  `icon` VARCHAR(50),
  `created_by` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `expires_at` TIMESTAMP NULL,
  `is_expired` TINYINT(1) DEFAULT 0,
  FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_event_date` (`event_date`),
  INDEX `idx_expires_at` (`expires_at`),
  INDEX `idx_is_expired` (`is_expired`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## What This Script Does

| Component | Purpose |
|-----------|---------|
| `id` | Unique event identifier (auto-incrementing) |
| `title` | Event name (required, max 255 chars) |
| `description` | Event details (optional) |
| `event_date` | Unix timestamp of when event occurs (required) |
| `location` | Event location (optional) |
| `icon` | Emoji icon for event (optional) |
| `created_by` | Admin user ID who created event (required) |
| `created_at` | Timestamp when event was created (auto) |
| `expires_at` | Timestamp when event expires (auto-calculated) |
| `is_expired` | Soft-delete flag (0=active, 1=expired) |
| **Indexes** | `event_date`, `expires_at`, `is_expired` for fast queries |
| **Foreign Key** | Links to `users` table for creator |

---

## Verification Steps

After running the script, verify the table was created:

### Check 1: Table Exists
```sql
SHOW TABLES LIKE 'admin_shared_events';
```

Expected result:
```
+-----------------------------+
| Tables_in_miu_hub           |
+-----------------------------+
| admin_shared_events         |
+-----------------------------+
```

### Check 2: Table Structure
```sql
DESCRIBE admin_shared_events;
```

Expected result: 10 columns with correct types

### Check 3: Indexes
```sql
SHOW INDEXES FROM admin_shared_events;
```

Expected result: 4 indexes (PRIMARY, created_by FK, event_date, expires_at, is_expired)

---

## Important Notes

✅ **Safe to Run Multiple Times** - Uses `IF NOT EXISTS`, won't cause errors if table already exists

✅ **No Data Loss** - Only creates table, doesn't modify existing data

✅ **Automatic Initialization** - PHP code in `db.php` will also create this table on first run, but running this script ensures it's created immediately

✅ **Foreign Key** - Automatically deletes events if admin user is deleted

✅ **Charset** - Uses `utf8mb4` for full emoji support

---

## After Setup

Once the table is created:

1. ✅ Backend code is ready (no additional setup needed)
2. ✅ Frontend code is ready (no additional setup needed)
3. ✅ Admin Panel will have "Share Events" tab
4. ✅ Admins can create events immediately
5. ✅ Events appear in Home Page Events Card

---

## Troubleshooting

### "Table already exists" error
- This is fine! The script uses `IF NOT EXISTS` so it won't cause issues
- Your table is already set up

### "Foreign key constraint fails"
- Make sure `users` table exists
- Make sure you're using the correct database (`miu_hub`)

### "Access denied" error
- Make sure you have admin/root privileges
- Use phpMyAdmin if command line access is restricted

### Table created but features not working
- Clear browser cache
- Restart your web server
- Check that user has admin role in database

---

## That's It!

Your database is now ready for the Admin Event Sharing feature. No other database changes are needed.

