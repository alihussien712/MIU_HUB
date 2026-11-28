# Admin Event Sharing Feature - Implementation Guide

## Overview

This document provides a complete implementation guide for the Admin Event Sharing feature, which allows admins to create, manage, and share time-bound events that automatically appear in the Home Page Events Card and auto-expire.

---

## Architecture Summary

### System Design

```
┌─────────────────────────────────────────────────────────────┐
│                    Admin Panel (React)                       │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  New "Share Events" Tab                              │   │
│  │  - Create Event Form                                 │   │
│  │  - Event List with Edit/Delete                       │   │
│  │  - Status Filters (All/Active/Expired)               │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│              New Admin Event API Endpoints (PHP)             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ POST   /admin/events/create                          │   │
│  │ GET    /admin/events/list                            │   │
│  │ PUT    /admin/events/{id}                            │   │
│  │ DELETE /admin/events/{id}                            │   │
│  │ GET    /events/upcoming (MODIFIED)                   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│         Database: admin_shared_events Table (MySQL)          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ - id, title, description, event_date                │   │
│  │ - location, icon, created_by, created_at            │   │
│  │ - expires_at, is_expired                            │   │
│  │ - Indexes: event_date, expires_at, is_expired       │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│         Home Page Events Card (React - No Changes)           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ - Fetches from /events/upcoming                      │   │
│  │ - Displays up to 5 non-expired events                │   │
│  │ - Auto-includes admin-shared events                  │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### New Table: `admin_shared_events`

```sql
CREATE TABLE IF NOT EXISTS admin_shared_events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    event_date BIGINT NOT NULL,
    location VARCHAR(255),
    icon VARCHAR(50),
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,
    is_expired TINYINT(1) DEFAULT 0,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_event_date (event_date),
    INDEX idx_expires_at (expires_at),
    INDEX idx_is_expired (is_expired)
);
```

**Column Descriptions:**
- `id`: Unique event identifier
- `title`: Event name (max 255 chars, required)
- `description`: Event details (optional)
- `event_date`: Unix timestamp of event occurrence (required)
- `location`: Event location (optional)
- `icon`: Single emoji icon (optional, default: 📌)
- `created_by`: Admin user ID who created the event (required)
- `created_at`: Timestamp when event was created
- `expires_at`: Timestamp when event should expire (auto-calculated)
- `is_expired`: Soft-delete flag (0 = active, 1 = expired/deleted)

---

## API Endpoints

### 1. Create Admin Event

**Endpoint:** `POST /admin/events/create`

**Authentication:** JWT required, admin+ role

**Request Body:**
```json
{
  "title": "Campus Orientation",
  "description": "Welcome to campus! Join us for orientation.",
  "event_date": 1704067200,
  "location": "Main Hall",
  "icon": "📌",
  "duration_hours": 24
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "id": 1,
  "message": "Event created and shared successfully"
}
```

**Error Responses:**
- `400`: Missing required fields or title > 255 chars
- `401`: Unauthorized (no JWT)
- `403`: Forbidden (not admin)
- `500`: Server error

---

### 2. Get Admin Events

**Endpoint:** `GET /admin/events/list`

**Authentication:** JWT required, admin+ role

**Query Parameters:**
- `status`: `all` | `active` | `expired` (default: `all`)
- `page`: Page number (default: 1)
- `limit`: Results per page (default: 20)

**Response (200 OK):**
```json
{
  "success": true,
  "events": [
    {
      "id": 1,
      "title": "Campus Orientation",
      "description": "Welcome to campus!",
      "event_date": 1704067200,
      "location": "Main Hall",
      "icon": "📌",
      "expires_at": "2024-01-01 12:00:00",
      "is_expired": 0,
      "created_by": 5,
      "created_by_name": "Admin Name",
      "created_at": "2024-01-01 10:00:00"
    }
  ],
  "total": 10,
  "page": 1,
  "limit": 20
}
```

---

### 3. Update Admin Event

**Endpoint:** `PUT /admin/events/{id}`

**Authentication:** JWT required, admin+ role

**Request Body:** Same as POST /admin/events/create

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Event updated successfully"
}
```

**Error Responses:**
- `400`: Validation error
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Event not found or no permission

---

### 4. Delete Admin Event

**Endpoint:** `DELETE /admin/events/{id}`

**Authentication:** JWT required, admin+ role

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Event deleted successfully"
}
```

**Error Responses:**
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Event not found or no permission

---

### 5. Get Upcoming Events (MODIFIED)

**Endpoint:** `GET /events/upcoming`

**Authentication:** None required (public)

**Behavior Changes:**
- Now includes events from `admin_shared_events` table
- Filters out expired events: `is_expired = 0 AND (expires_at IS NULL OR expires_at > NOW())`
- Merges with legacy `events` table (if exists)
- Returns up to 5 events sorted by `event_date ASC`

**Response (200 OK):**
```json
{
  "success": true,
  "events": [
    {
      "id": 1,
      "title": "Campus Orientation",
      "description": "Welcome to campus!",
      "event_date": 1704067200,
      "location": "Main Hall",
      "icon": "📌"
    }
  ]
}
```

---

## Event Expiration Logic

### Query-Time Filtering (Primary Method)

Events are automatically filtered out when queried if:
- `is_expired = 1` (soft-deleted), OR
- `expires_at <= NOW()` (past expiration time)

**Query Example:**
```sql
SELECT * FROM admin_shared_events 
WHERE is_expired = 0 AND (expires_at IS NULL OR expires_at > NOW())
ORDER BY event_date ASC
```

### Soft-Delete Approach

- Events are never physically deleted from the database
- `is_expired` flag marks them as expired/deleted
- Preserves audit trail and historical data
- Can be restored if needed (admin can manually update `is_expired = 0`)

### Duration Calculation

When creating/updating an event:
```php
$expiresAt = date('Y-m-d H:i:s', time() + ($durationHours * 3600));
```

Example:
- Event created at: 2024-01-01 10:00:00
- Duration: 24 hours
- Expires at: 2024-01-02 10:00:00

---

## Implementation Details

### Backend Files Modified

#### 1. `backend/src/db.php`
- Added `admin_shared_events` table creation in `init_db()` function
- Table is auto-created on first database initialization

#### 2. `backend/src/events.php`
- Modified `getUpcomingEvents()`: Now fetches from both `admin_shared_events` and legacy `events` table
- Added `createAdminEvent()`: Creates new admin-shared event
- Added `getAdminEvents()`: Lists admin events with pagination and status filtering
- Added `updateAdminEvent()`: Updates existing event (admin only)
- Added `deleteAdminEvent()`: Soft-deletes event by setting `is_expired = 1`

#### 3. `backend/public/index.php`
- Added new route block for `/admin/events/*` endpoints
- Routes:
  - `POST /admin/events/create` → `createAdminEvent()`
  - `GET /admin/events/list` → `getAdminEvents()`
  - `PUT /admin/events/{id}` → `updateAdminEvent()`
  - `DELETE /admin/events/{id}` → `deleteAdminEvent()`

### Frontend Files Modified

#### 1. `frontend/src/pages/AdminDashboard.jsx`
- Added imports: `FiCalendar`, `FiEdit2`, `FiX`
- Added "Share Events" tab to `TABS` array
- Added state variables:
  - `events`: Array of admin events
  - `eventStatusFilter`: Filter state (all/active/expired)
  - `showEventForm`: Toggle event creation form
  - `editingEvent`: Currently editing event
  - `eventFormData`: Form input state
- Added functions:
  - `loadEvents()`: Fetch events from API
  - `handleCreateEvent()`: Create/update event
  - `handleDeleteEvent()`: Delete event
  - `handleEditEvent()`: Load event for editing
- Added `renderEvents()`: Complete UI for event management
- Updated `useEffect` hooks to load events when tab is active
- Added event tab rendering in return statement

### No Changes Required

- `frontend/src/pages/Home.jsx`: Events Card automatically includes new events
- `frontend/src/api/api.js`: Axios client already configured for admin endpoints
- Other components: No breaking changes

---

## Security Features

### Authentication & Authorization
- All admin endpoints require valid JWT token
- `isAdmin()` check ensures only admin/superadmin/moderator can manage events
- Soft-delete prevents accidental data loss

### Input Validation
- Title: Required, max 255 characters
- Event Date: Required, Unix timestamp
- Duration: 1-720 hours (30 days max)
- Description, Location, Icon: Optional, no length restrictions

### Database Security
- Prepared statements prevent SQL injection
- Foreign key constraint: `created_by` references `users.id`
- Indexes optimize query performance

---

## Backward Compatibility

### Existing Functionality Preserved
- Legacy `events` table still works
- Existing `/events/upcoming` endpoint unchanged (only query logic modified)
- Home Page Events Card displays both legacy and new events
- No breaking changes to existing APIs

### Migration Path
- Old events continue to work alongside new admin events
- Can gradually migrate to new system
- No data loss or downtime required

---

## Testing Checklist

### Backend Testing

#### 1. Database
- [ ] `admin_shared_events` table created successfully
- [ ] Columns and indexes present
- [ ] Foreign key constraint works

#### 2. Event Creation
- [ ] POST /admin/events/create with valid data → 201
- [ ] POST /admin/events/create without title → 400
- [ ] POST /admin/events/create without JWT → 401
- [ ] POST /admin/events/create as non-admin → 403

#### 3. Event Retrieval
- [ ] GET /admin/events/list returns all events
- [ ] GET /admin/events/list?status=active filters correctly
- [ ] GET /admin/events/list?status=expired filters correctly
- [ ] GET /events/upcoming includes non-expired admin events
- [ ] GET /events/upcoming excludes expired events

#### 4. Event Update
- [ ] PUT /admin/events/{id} with valid data → 200
- [ ] PUT /admin/events/{id} with invalid data → 400
- [ ] PUT /admin/events/{id} non-existent → 404

#### 5. Event Deletion
- [ ] DELETE /admin/events/{id} → 200
- [ ] DELETE /admin/events/{id} sets is_expired = 1
- [ ] Deleted event excluded from /events/upcoming

### Frontend Testing

#### 1. Admin Panel
- [ ] "Share Events" tab appears in TABS
- [ ] Tab is clickable and loads events
- [ ] Create Event button opens form
- [ ] Form validation works (title required, date required)

#### 2. Event Creation
- [ ] Form submits with valid data
- [ ] Success toast appears
- [ ] Event appears in list
- [ ] Form resets after submission

#### 3. Event Management
- [ ] Edit button loads event data into form
- [ ] Delete button removes event from list
- [ ] Status filters work (All/Active/Expired)
- [ ] Refresh button reloads events

#### 4. Home Page Integration
- [ ] Events Card displays admin-shared events
- [ ] Expired events don't appear
- [ ] Event data displays correctly (title, date, location, icon)
- [ ] Up to 5 events shown

---

## Verification Steps

### Step 1: Verify Database
```bash
# Connect to MySQL and run:
SHOW TABLES LIKE 'admin_shared_events';
DESCRIBE admin_shared_events;
SHOW INDEXES FROM admin_shared_events;
```

Expected output:
- Table exists with all columns
- Indexes on event_date, expires_at, is_expired

### Step 2: Test API Endpoints

#### Create Event
```bash
curl -X POST http://localhost:8000/api/admin/events/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Event",
    "event_date": 1704067200,
    "location": "Test Location",
    "icon": "🎉",
    "duration_hours": 24
  }'
```

#### Get Events
```bash
curl http://localhost:8000/api/admin/events/list \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Get Upcoming Events (Public)
```bash
curl http://localhost:8000/api/events/upcoming
```

### Step 3: Test Admin Panel
1. Log in as admin user
2. Navigate to Admin Dashboard
3. Click "Share Events" tab
4. Create a test event
5. Verify event appears in list
6. Edit event and verify changes
7. Delete event and verify removal

### Step 4: Test Home Page
1. Log out or open in incognito window
2. Go to Home Page
3. Check Events Card in right sidebar
4. Verify admin-created event appears
5. Wait for expiration time and verify event disappears

---

## Performance Considerations

### Query Optimization
- Indexes on `event_date`, `expires_at`, `is_expired` ensure fast filtering
- Pagination (default 20 per page) prevents large result sets
- Prepared statements prevent query plan analysis overhead

### Caching Opportunities
- Frontend: Cache events for 5 minutes before refetching
- Backend: Consider Redis for frequently accessed events
- Home Page: Sidebar refreshes every 10 minutes

### Scalability
- Soft-delete preserves historical data without table bloat
- Indexes prevent full table scans
- Pagination handles large event lists
- Can archive old events to separate table if needed

---

## Future Enhancements

### Phase 2 (Optional)
- [ ] Event categories/tags
- [ ] Event image uploads
- [ ] Email notifications for upcoming events
- [ ] Event RSVP system
- [ ] Recurring events
- [ ] Event analytics (views, clicks)

### Phase 3 (Optional)
- [ ] Calendar view in Admin Panel
- [ ] Event templates
- [ ] Bulk event import/export
- [ ] Event scheduling (publish at specific time)
- [ ] Event moderation workflow

---

## Troubleshooting

### Events Not Appearing in Home Page
1. Check `is_expired` flag is 0
2. Verify `expires_at` is in future
3. Check `/events/upcoming` API response
4. Verify event_date is Unix timestamp (seconds, not milliseconds)

### Admin Events Tab Not Loading
1. Verify user has admin role
2. Check JWT token is valid
3. Check browser console for API errors
4. Verify `/admin/events/list` endpoint responds

### Event Expiration Not Working
1. Check server timezone is correct
2. Verify `expires_at` column has correct datetime
3. Check query filtering logic in `getUpcomingEvents()`
4. Manually set `is_expired = 1` to test

### Form Validation Issues
1. Title must be non-empty and ≤ 255 chars
2. Event date must be selected
3. Duration must be 1-720 hours
4. Check browser console for validation errors

---

## Summary

The Admin Event Sharing feature is now fully implemented with:

✅ **Backend:** Complete CRUD API for admin events  
✅ **Database:** New `admin_shared_events` table with proper schema  
✅ **Frontend:** Admin Panel "Share Events" tab with full UI  
✅ **Integration:** Home Page Events Card automatically displays new events  
✅ **Expiration:** Automatic event expiration via query-time filtering  
✅ **Security:** Admin-only access with proper authentication  
✅ **Backward Compatibility:** No breaking changes to existing functionality  

All code is production-ready and follows best practices for security, performance, and maintainability.

