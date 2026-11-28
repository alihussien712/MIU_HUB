# Suspend & Reinstate User Functionality Guide

## Overview

The Suspend and Reinstate functionality provides admins with professional account management tools to temporarily suspend user accounts and reinstate them when appropriate. This system includes comprehensive logging, validation, and security checks.

## Database Schema

### Users Table Updates
```sql
ALTER TABLE users
ADD COLUMN account_status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
ADD COLUMN suspended_at DATETIME NULL,
ADD COLUMN suspension_reason VARCHAR(255) NULL;

CREATE INDEX idx_account_status ON users(account_status);
```

### Admin User Actions Log Table
```sql
CREATE TABLE IF NOT EXISTS admin_user_actions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT NOT NULL,
    user_id INT NOT NULL,
    action ENUM('suspend', 'reinstate') NOT NULL,
    reason VARCHAR(255) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Backend Implementation

### API Endpoints

#### 1. Suspend User Account
**Endpoint:** `POST /api/admin/users/{userId}/suspend`

**Request Body:**
```json
{
  "reason": "Violation of community guidelines"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "User suspended successfully"
}
```

**Response (Error):**
```json
{
  "error": "User is already suspended"
}
```

**Status Codes:**
- `200`: Success
- `400`: Bad request (missing reason, user already suspended, reason too long)
- `403`: Unauthorized (not admin)
- `404`: User not found
- `500`: Server error

**Validation:**
- Admin authentication required
- Reason is mandatory (max 255 characters)
- User must be in 'active' status
- Transaction-based with rollback on failure

**Actions Performed:**
1. Update user `account_status` to 'suspended'
2. Set `suspended_at` to current timestamp
3. Store `suspension_reason`
4. Hide all user's posts (set status to 'hidden')
5. Set user offline status
6. Log action in `admin_user_actions` table
7. Send notification to suspended user

#### 2. Reinstate User Account
**Endpoint:** `POST /api/admin/users/{userId}/reinstate`

**Request Body:**
```json
{}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "User reinstated successfully"
}
```

**Response (Error):**
```json
{
  "error": "User is already active"
}
```

**Status Codes:**
- `200`: Success
- `400`: Bad request (user already active)
- `403`: Unauthorized (not admin)
- `404`: User not found
- `500`: Server error

**Actions Performed:**
1. Update user `account_status` to 'active'
2. Clear `suspended_at` and `suspension_reason`
3. Restore all user's posts (set status to 'open')
4. Log action in `admin_user_actions` table
5. Send notification to reinstated user

#### 3. Get Admin Action Logs
**Endpoint:** `GET /api/admin/action-logs?page=1`

**Response:**
```json
[
  {
    "id": 1,
    "admin_id": 5,
    "user_id": 12,
    "action": "suspend",
    "reason": "Violation of community guidelines",
    "created_at": "2025-12-12 14:30:00",
    "admin_name": "John Admin",
    "user_name": "Jane User",
    "user_email": "jane@example.com"
  }
]
```

### Backend Code Structure

**File:** `backend/src/admin.php`

#### Function: `suspendUserAccount($userId, $data)`
- Validates admin access
- Checks user existence and current status
- Validates suspension reason (required, max 255 chars)
- Uses database transactions for atomicity
- Logs action with admin ID and reason
- Sends notification to user
- Returns success/error response

#### Function: `reinstateUserAccount($userId, $data)`
- Validates admin access
- Checks user existence and current status
- Uses database transactions for atomicity
- Restores user posts to 'open' status
- Logs action in admin_user_actions
- Sends notification to user
- Returns success/error response

#### Function: `getAdminActionLogs($page, $limit)`
- Requires admin access
- Joins with users table to get admin and user names
- Supports pagination
- Returns formatted action logs with timestamps

### Security Features

1. **Admin-Only Access:** All endpoints require admin authentication via JWT
2. **Input Validation:** Reason field validated for length and content
3. **Transaction Safety:** Database operations wrapped in transactions with rollback
4. **Idempotency Checks:** Prevents suspending already-suspended users
5. **Audit Logging:** All actions logged with admin ID, user ID, and timestamp
6. **Status Verification:** Checks current account status before operations

## Frontend Implementation

### Components Updated

**File:** `frontend/src/pages/AdminDashboard.jsx`

#### New Tab: Action Logs
- Displays all admin actions (suspend/reinstate)
- Shows admin name, user name, action type, reason, and timestamp
- Color-coded badges for action types (red for suspend, green for reinstate)
- Refresh button for manual updates

#### User Management Table Updates
- **Account Status Column:** Shows both online/offline and active/suspended status
- **Dynamic Action Buttons:** 
  - Shows "Suspend" button for active users
  - Shows "Reinstate" button for suspended users
  - Delete button always available

#### New Functions

**`handleSuspend(userId, userName)`**
- Prompts admin for suspension reason
- Validates reason (required, max 255 chars)
- Shows confirmation dialog with reason
- Calls suspend API endpoint
- Refreshes user list on success
- Shows error toast on failure

**`handleReinstate(userId, userName)`**
- Shows confirmation dialog
- Calls reinstate API endpoint
- Refreshes user list on success
- Shows error toast on failure

**`loadActionLogs()`**
- Fetches admin action logs from backend
- Updates action logs state
- Handles loading and error states

### UI/UX Features

1. **Status Badges:**
   - Active users: Green "Active" badge
   - Suspended users: Red "Suspended" badge
   - Online/Offline status displayed separately

2. **Confirmation Dialogs:**
   - Suspend: Shows reason before confirmation
   - Reinstate: Warns about post restoration

3. **Real-Time Updates:**
   - User list refreshes after suspend/reinstate
   - Action logs tab shows all historical actions
   - Toast notifications for success/error feedback

4. **Professional Design:**
   - Clean, modern UI with Tailwind CSS
   - Responsive layout for mobile/desktop
   - Color-coded action types
   - Clear visual hierarchy

## Login Middleware

**File:** `backend/src/auth_jwt.php`

### Function: `checkAccountStatus($user)`
- Checks if user account is suspended
- Returns suspension details if suspended
- Returns null if account is active

### Login Flow
1. Verify email and password
2. Check account status
3. If suspended, return 403 error with suspension details
4. If active, proceed with token generation

**Response (Suspended User):**
```json
{
  "error": "Account suspended",
  "suspension": {
    "suspended": true,
    "reason": "Violation of community guidelines",
    "suspendedAt": "2025-12-12 14:30:00"
  }
}
```

## Testing Guide

### Test Case 1: Suspend Active User
1. Navigate to Admin Dashboard → Manage Users
2. Find an active user
3. Click "Suspend" button
4. Enter suspension reason
5. Confirm action
6. Verify:
   - User status changes to "Suspended"
   - User's posts are hidden
   - Action appears in Action Logs tab
   - User receives notification

### Test Case 2: Reinstate Suspended User
1. Navigate to Admin Dashboard → Manage Users
2. Find a suspended user
3. Click "Reinstate" button
4. Confirm action
5. Verify:
   - User status changes to "Active"
   - User's posts are restored
   - Action appears in Action Logs tab
   - User receives notification

### Test Case 3: Login with Suspended Account
1. Suspend a user account
2. Attempt to login with that user's credentials
3. Verify:
   - Login fails with 403 error
   - Error message shows suspension reason
   - User cannot access any protected routes

### Test Case 4: View Action Logs
1. Perform several suspend/reinstate actions
2. Navigate to Admin Dashboard → Action Logs
3. Verify:
   - All actions are listed with correct details
   - Admin names are displayed correctly
   - Timestamps are accurate
   - Action types are color-coded

### Test Case 5: Error Handling
1. Try to suspend already suspended user → Should show error
2. Try to reinstate already active user → Should show error
3. Try to suspend with empty reason → Should show error
4. Try to suspend with reason > 255 chars → Should show error

## API Integration

### Frontend API Calls

```javascript
// Suspend user
await api.post(`/admin/users/${userId}/suspend`, {
  reason: "Violation of community guidelines"
});

// Reinstate user
await api.post(`/admin/users/${userId}/reinstate`, {});

// Get action logs
const res = await api.get('/admin/action-logs');
```

### Error Handling

All API calls include error handling with user-friendly toast messages:
- Success: Green toast with confirmation message
- Error: Red toast with error details from backend

## Database Queries

### Get User Status
```sql
SELECT account_status, suspended_at, suspension_reason 
FROM users 
WHERE id = ?;
```

### Get All Suspended Users
```sql
SELECT * FROM users 
WHERE account_status = 'suspended' 
ORDER BY suspended_at DESC;
```

### Get Admin Action History
```sql
SELECT aaa.*, admin.display_name AS admin_name, user.display_name AS user_name
FROM admin_user_actions aaa
LEFT JOIN users admin ON aaa.admin_id = admin.id
LEFT JOIN users user ON aaa.user_id = user.id
ORDER BY aaa.created_at DESC;
```

## Performance Considerations

1. **Index on account_status:** Enables fast filtering of suspended users
2. **Transaction-based operations:** Ensures data consistency
3. **Pagination support:** Action logs support pagination for large datasets
4. **Efficient queries:** Uses JOINs to fetch related data in single query

## Security Best Practices

1. **Admin-only access:** All endpoints require admin role verification
2. **Input validation:** All user inputs validated before processing
3. **Transaction safety:** Database operations are atomic
4. **Audit trail:** Complete logging of all admin actions
5. **User notification:** Suspended users are notified of action
6. **Status verification:** Prevents duplicate operations

## Troubleshooting

### User Cannot Login After Suspension
- Check `account_status` in users table
- Verify suspension reason is stored
- Check notification was sent

### Action Logs Not Showing
- Verify `admin_user_actions` table exists
- Check admin has proper permissions
- Verify API endpoint is accessible

### Posts Not Hidden After Suspension
- Check posts table for correct author_id
- Verify status field is being updated
- Check for transaction rollback errors

## Future Enhancements

1. **Temporary Suspensions:** Add expiration date for automatic reinstatement
2. **Suspension Tiers:** Different suspension levels (warning, temporary, permanent)
3. **Appeal System:** Allow users to appeal suspensions
4. **Bulk Operations:** Suspend multiple users at once
5. **Suspension History:** View all suspensions for a user
6. **Advanced Filtering:** Filter action logs by action type, date range, admin

## Conclusion

The Suspend and Reinstate functionality provides a robust, secure, and user-friendly system for managing user accounts. With comprehensive logging, validation, and error handling, admins can confidently manage community standards while maintaining transparency through detailed audit trails.
