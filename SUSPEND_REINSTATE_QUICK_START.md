# Suspend & Reinstate - Quick Start Guide

## 5-Minute Overview

The Suspend/Reinstate system allows admins to temporarily disable user accounts while maintaining an audit trail. Suspended users cannot login, and their posts are hidden.

## Key Features

✅ Professional suspend/reinstate UI in Admin Dashboard
✅ Comprehensive action logging with admin ID and reason
✅ Login blocking for suspended users
✅ Automatic post hiding/restoration
✅ User notifications
✅ Transaction-safe database operations
✅ Full error handling and validation

## Database Setup

Run these SQL commands:

```sql
-- Add columns to users table
ALTER TABLE users
ADD COLUMN account_status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
ADD COLUMN suspended_at DATETIME NULL,
ADD COLUMN suspension_reason VARCHAR(255) NULL;

CREATE INDEX idx_account_status ON users(account_status);

-- Create admin action logs table
CREATE TABLE IF NOT EXISTS admin_user_actions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT NOT NULL,
    user_id INT NOT NULL,
    action ENUM('suspend', 'reinstate') NOT NULL,
    reason VARCHAR(255) NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## API Endpoints

### Suspend User
```
POST /api/admin/users/{userId}/suspend
Content-Type: application/json

{
  "reason": "Violation of community guidelines"
}
```

### Reinstate User
```
POST /api/admin/users/{userId}/reinstate
Content-Type: application/json

{}
```

### Get Action Logs
```
GET /api/admin/action-logs?page=1
```

## Frontend Usage

### In Admin Dashboard
1. Go to "Manage Users" tab
2. Find user and click "Suspend" (for active) or "Reinstate" (for suspended)
3. Enter reason (suspend only) and confirm
4. View all actions in "Action Logs" tab

### Code Example
```javascript
// Suspend user
await api.post(`/admin/users/${userId}/suspend`, {
  reason: "Violation of community guidelines"
});

// Reinstate user
await api.post(`/admin/users/${userId}/reinstate`, {});

// Get logs
const logs = await api.get('/admin/action-logs');
```

## Backend Code Locations

| Function | File | Purpose |
|----------|------|---------|
| `suspendUserAccount()` | `backend/src/admin.php` | Suspend user with logging |
| `reinstateUserAccount()` | `backend/src/admin.php` | Reinstate user with logging |
| `getAdminActionLogs()` | `backend/src/admin.php` | Fetch action history |
| `checkAccountStatus()` | `backend/src/auth_jwt.php` | Block suspended users from login |

## Frontend Code Locations

| Component | File | Purpose |
|-----------|------|---------|
| `handleSuspend()` | `frontend/src/pages/AdminDashboard.jsx` | Suspend with reason prompt |
| `handleReinstate()` | `frontend/src/pages/AdminDashboard.jsx` | Reinstate with confirmation |
| `renderActionLogs()` | `frontend/src/pages/AdminDashboard.jsx` | Display action history |
| User Status Badge | `frontend/src/pages/AdminDashboard.jsx` | Show Active/Suspended status |

## What Happens When User is Suspended

1. ✅ Account status set to 'suspended'
2. ✅ Suspension timestamp recorded
3. ✅ All user posts hidden
4. ✅ User set offline
5. ✅ Action logged with admin ID and reason
6. ✅ User notification sent

## What Happens When User is Reinstated

1. ✅ Account status set to 'active'
2. ✅ Suspension timestamp cleared
3. ✅ All user posts restored to 'open'
4. ✅ Action logged
5. ✅ User notification sent

## What Happens When Suspended User Tries to Login

1. ✅ Credentials verified
2. ✅ Account status checked
3. ✅ 403 error returned with suspension reason
4. ✅ No JWT token generated
5. ✅ User cannot access any protected routes

## Error Handling

| Error | HTTP Code | Cause |
|-------|-----------|-------|
| User already suspended | 400 | Cannot suspend already suspended user |
| User already active | 400 | Cannot reinstate already active user |
| Missing reason | 400 | Suspension reason required |
| Reason too long | 400 | Max 255 characters |
| User not found | 404 | Invalid user ID |
| Not admin | 403 | Insufficient permissions |
| Server error | 500 | Database transaction failed |

## Testing

### Test Suspend
```bash
# 1. Get user ID
# 2. Call suspend endpoint with reason
curl -X POST http://localhost/api/admin/users/12/suspend \
  -H "Authorization: Bearer {admin_token}" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Violation of guidelines"}'

# 3. Check user status changed to 'suspended'
# 4. Check posts are hidden
# 5. Check action logged
```

### Test Login Block
```bash
# 1. Try to login with suspended user
curl -X POST http://localhost/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"suspended@example.com","password":"password"}'

# 2. Verify 403 error with suspension details
```

### Test Reinstate
```bash
# 1. Call reinstate endpoint
curl -X POST http://localhost/api/admin/users/12/reinstate \
  -H "Authorization: Bearer {admin_token}" \
  -H "Content-Type: application/json" \
  -d '{}'

# 2. Check user status changed to 'active'
# 3. Check posts are restored
# 4. Check action logged
```

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| Suspend button not showing | Check user `account_status` column exists |
| Posts not hiding | Verify posts table has `author_id` column |
| Login still works | Check `checkAccountStatus()` is called in `loginJwt()` |
| Action logs empty | Verify `admin_user_actions` table exists and has data |
| 403 error on suspend | Verify user is admin role in JWT token |

## Security Checklist

- [x] Only admins can suspend/reinstate
- [x] Suspension reason validated (required, max 255 chars)
- [x] Database transactions ensure atomicity
- [x] All actions logged with admin ID
- [x] Suspended users blocked from login
- [x] User notifications sent
- [x] Error messages don't leak sensitive info
- [x] Input validation prevents SQL injection

## Performance Tips

1. **Index:** `idx_account_status` enables fast filtering
2. **Transactions:** Atomic operations prevent inconsistency
3. **Pagination:** Action logs support pagination
4. **Lazy Loading:** Components load data only when needed

## Files Modified Summary

### Backend (3 files)
- `backend/src/admin.php` - Added suspend/reinstate/logs functions
- `backend/src/auth_jwt.php` - Added suspension check in login
- `backend/public/index.php` - Added 3 new routes

### Frontend (1 file)
- `frontend/src/pages/AdminDashboard.jsx` - Added UI and handlers

## Next Steps

1. Run database migrations (SQL commands above)
2. Test suspend/reinstate in Admin Dashboard
3. Test login blocking with suspended account
4. View action logs to verify logging
5. Deploy to production

## Support

For detailed documentation, see:
- `SUSPEND_REINSTATE_GUIDE.md` - Complete technical guide
- `SUSPEND_REINSTATE_IMPLEMENTATION_SUMMARY.md` - Implementation details

## Version Info

- **Implemented:** December 2025
- **Status:** Production Ready
- **Database:** MySQL with transactions
- **Frontend:** React with Tailwind CSS
- **Backend:** PHP with PDO
