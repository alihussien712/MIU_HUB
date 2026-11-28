-- Populate user names in help_support_clicks table and add user_name column
-- This script will update existing support records with user names and add a user_name column

-- Step 1: Add user_name column to help_support_clicks table
ALTER TABLE help_support_clicks 
ADD COLUMN user_name VARCHAR(255) DEFAULT NULL 
AFTER user_id;

-- Step 2: Update existing records with user names from users table
UPDATE help_support_clicks hsc
INNER JOIN users u ON hsc.user_id = u.id
SET hsc.user_name = u.display_name
WHERE hsc.user_name IS NULL;

-- Step 3: For any remaining NULL display_names, use email as fallback
UPDATE help_support_clicks hsc
INNER JOIN users u ON hsc.user_id = u.id
SET hsc.user_name = SUBSTRING_INDEX(u.email, '@', 1)
WHERE hsc.user_name IS NULL AND u.email IS NOT NULL;

-- Step 4: For any remaining NULL records, use "Anonymous User" as final fallback
UPDATE help_support_clicks 
SET user_name = 'Anonymous User'
WHERE user_name IS NULL;

-- Step 5: Add index on user_name for better query performance
ALTER TABLE help_support_clicks 
ADD INDEX idx_user_name (user_name);

-- Step 6: Verify the updates
SELECT 
    hsc.id,
    hsc.post_id,
    hsc.user_id,
    hsc.user_name,
    u.display_name as original_display_name,
    u.email
FROM help_support_clicks hsc
LEFT JOIN users u ON hsc.user_id = u.id
ORDER BY hsc.created_at DESC;
