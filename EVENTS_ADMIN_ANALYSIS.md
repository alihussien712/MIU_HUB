# Events Admin Feature - Deep Analysis & Architecture

## Phase 1: Current Events Card Implementation Analysis

### 1.1 Frontend - Home Page Events Card

**Location:** `frontend/src/pages/Home.jsx` (lines 1080-1110)

**Current Implementation:**
- Events Card displays in the right sidebar under "Upcoming" section
- Fetches data from `/events/upcoming` API endpoint
- Displays up to 5 events ordered by `event_date` ASC
- Renders event data with: `id`, `title`, `description`, `event_date`, `location`, `icon`

**Rendering Logic:**
```jsx
// Line 1099-1108
events.map((event) => (
  <div key={event.id} className="p-3 rounded-xl border border-gray-100">
    <div className="flex items-center gap-2 text-sm font-semibold text-gray-900">
      <span className="text-lg">{event.icon || '📌'}</span>
      {event.title}
    </div>
    <p className="text-xs text-gray-500 mt-1">{formatEventDate(event.event_date)}</p>
    {event.location && <p className="text-xs text-gray-400">{event.location}</p>}
  </div>
))
```

**Data Fetching:**
- Endpoint: `GET /events/upcoming`
- Called in `fetchSidebarData()` (line 335-359)
- Polling interval: 10 minutes (SIDEBAR_REFRESH_INTERVAL = 600000ms)
- Response format: `{ success: true, events: [...] }`

**Date Formatting:**
- Function: `formatEventDate()` (line 76-81)
- Converts Unix timestamp or ISO date to readable format
- Format: "Mon, Jan 01 · 12:00 PM"

---

### 1.2 Backend - Events API

**Location:** `backend/src/events.php`

**Current Endpoints:**

#### GET /events/upcoming
- **Purpose:** Fetch upcoming events for sidebar display
- **Auth:** None required
- **Response:**
```json
{
  "success": true,
  "events": [
    {
      "id": 1,
      "title": "Campus Orientation",
      "description": "Welcome to campus",
      "event_date": 1704067200,
      "location": "Main Hall",
      "icon": "📌"
    }
  ]
}
```
- **Query:** `SELECT id, title, description, event_date, location, icon FROM events ORDER BY event_date ASC LIMIT 5`
- **Note:** No expiration filtering currently implemented

#### POST /events/create
- **Purpose:** Admin-only event creation
- **Auth:** JWT required, admin role check
- **Request Body:**
```json
{
  "title": "string",
  "event_date": "timestamp or ISO string",
  "description": "string (optional)",
  "location": "string (optional)",
  "icon": "string (optional)"
}
```
- **Response:** `{ "success": true, "id": <event_id> }`
- **Validation:** title and event_date required
- **Status Code:** 201 on success, 422 on validation error, 403 on auth error

**Database Table:** `events`
- Columns: `id`, `title`, `description`, `event_date`, `location`, `icon`, `created_at`
- No expiration/deletion columns currently

---

### 1.3 Admin Panel Structure

**Location:** `frontend/src/pages/AdminDashboard.jsx`

**Current Tabs:**
1. **Manage Users** - User roles, suspension, deletion
2. **Moderate Content** - Posts & Comments moderation
3. **View Reports** - Report management
4. **Action Logs** - Admin action audit trail

**Permission System:**
- Roles: `user`, `moderator`, `superadmin`
- Admin check: `user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'moderator'`
- Superadmin-only actions: Role changes
- Moderator+ actions: Content moderation, suspensions

**API Pattern:**
- Endpoints: `/admin/*` (requires JWT + admin role)
- Response format: Standard JSON with error handling
- Toast notifications for user feedback

---

## Phase 2: Design - New "Share Event" Feature

### 2.1 Database Schema Changes

**New Table: `admin_shared_events`**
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
  INDEX (event_date),
  INDEX (expires_at),
  INDEX (is_expired)
);
```

**Key Design Decisions:**
- Separate table from existing `events` table (if it exists) to avoid breaking changes
- `event_date`: Unix timestamp for consistency with existing code
- `expires_at`: Auto-calculated or admin-specified expiration time
- `is_expired`: Flag for soft-deletion (preserves audit trail)
- Indexes on `event_date`, `expires_at`, `is_expired` for efficient queries

---

### 2.2 New API Endpoints

#### POST /admin/events/create
- **Purpose:** Admin creates and shares an event
- **Auth:** JWT required, admin+ role
- **Request:**
```json
{
  "title": "string (required, max 255)",
  "description": "string (optional)",
  "event_date": "number (Unix timestamp, required)",
  "location": "string (optional)",
  "icon": "string (optional, emoji)",
  "duration_hours": "number (optional, default 24)"
}
```
- **Response:**
```json
{
  "success": true,
  "id": 1,
  "message": "Event created and shared successfully"
}
```
- **Status Codes:** 201 (created), 400 (validation), 403 (auth), 500 (error)

#### GET /admin/events/list
- **Purpose:** Admin views all shared events (including expired)
- **Auth:** JWT required, admin+ role
- **Query Params:** `?status=all|active|expired&page=1&limit=20`
- **Response:**
```json
{
  "success": true,
  "events": [
    {
      "id": 1,
      "title": "...",
      "event_date": 1704067200,
      "expires_at": 1704153600,
      "is_expired": 0,
      "created_by": 5,
      "created_by_name": "Admin Name",
      "created_at": "2024-01-01T10:00:00Z"
    }
  ],
  "total": 10,
  "page": 1
}
```

#### PUT /admin/events/{id}
- **Purpose:** Admin edits an event
- **Auth:** JWT required, admin+ role
- **Request:** Same as POST /admin/events/create
- **Response:** `{ "success": true, "message": "Event updated" }`

#### DELETE /admin/events/{id}
- **Purpose:** Admin deletes an event (soft-delete via is_expired flag)
- **Auth:** JWT required, admin+ role
- **Response:** `{ "success": true, "message": "Event deleted" }`

#### GET /events/upcoming (MODIFIED)
- **Purpose:** Fetch upcoming non-expired events for Home Page
- **Auth:** None required
- **Behavior:** Only returns events where `is_expired = 0` AND `expires_at > NOW()`
- **Response:** Same as current (backward compatible)

---

### 2.3 Event Expiration Strategy

**Option A: Query-Time Filtering (Recommended)**
- Events are marked `is_expired = 1` only when queried past expiration
- No background job needed
- Minimal database writes
- Query: `WHERE is_expired = 0 AND (expires_at IS NULL OR expires_at > NOW())`

**Option B: Scheduled Cron Job**
- Runs every 5 minutes to mark expired events
- Batch updates: `UPDATE admin_shared_events SET is_expired = 1 WHERE expires_at <= NOW() AND is_expired = 0`
- More explicit, easier to audit
- Requires cron setup

**Chosen Approach:** Hybrid
- Query-time filtering for display (Option A)
- Optional cron job for cleanup (Option B) - can be added later
- Cron file location: `backend/cron/cleanup_expired_events.php`

---

### 2.4 Admin Panel UI - New "Share Event" Tab

**Location:** `frontend/src/pages/AdminDashboard.jsx`

**New Tab:** "Share Events" (icon: FiCalendar)

**UI Components:**
1. **Event Creation Form**
   - Title input (required)
   - Description textarea
   - Event Date/Time picker
   - Location input
   - Icon emoji picker
   - Duration selector (hours until expiration)
   - Submit button

2. **Events List**
   - Table showing all shared events
   - Columns: Title, Date, Expires, Status (Active/Expired), Created By, Actions
   - Status badges: Green (Active), Gray (Expired)
   - Action buttons: Edit, Delete, View Details
   - Refresh button

3. **Edit Modal**
   - Same form as creation
   - Pre-filled with event data
   - Save/Cancel buttons

---

## Phase 3: Integration Points

### 3.1 No Breaking Changes
- Existing `/events/upcoming` endpoint remains unchanged
- Existing Events Card rendering logic unchanged
- New events appear automatically in existing card (via modified query)
- Admin Panel gains new tab without affecting other tabs

### 3.2 Backward Compatibility
- Old `events` table (if exists) still works
- New `admin_shared_events` table is separate
- Frontend fetches from same `/events/upcoming` endpoint
- Query logic handles both tables (UNION if needed)

### 3.3 Permission Model
- Only admin/superadmin/moderator can create events
- Regular users see events in Home Page (read-only)
- Event creation logged in admin action logs (optional enhancement)

---

## Phase 4: Implementation Checklist

### Backend (PHP)
- [ ] Create `admin_shared_events` table in `db.php`
- [ ] Implement `POST /admin/events/create` in `events.php`
- [ ] Implement `GET /admin/events/list` in `events.php`
- [ ] Implement `PUT /admin/events/{id}` in `events.php`
- [ ] Implement `DELETE /admin/events/{id}` in `events.php`
- [ ] Modify `GET /events/upcoming` to include non-expired admin events
- [ ] Add routes to `backend/public/index.php`
- [ ] Add admin permission checks using `requireAdmin()`

### Frontend (React)
- [ ] Add "Share Events" tab to AdminDashboard TABS array
- [ ] Create event creation form component
- [ ] Create events list component with edit/delete actions
- [ ] Implement API calls for CRUD operations
- [ ] Add toast notifications for feedback
- [ ] Update Home Page Events Card (no changes needed - auto-includes new events)

### Optional Enhancements
- [ ] Create cron job for event cleanup
- [ ] Add event creation to admin action logs
- [ ] Add real-time event updates via Socket.IO

---

## Summary

**Current State:**
- Events Card displays from `/events/upcoming` endpoint
- Admin can create events via `/events/create` (POST)
- No expiration mechanism exists
- No admin UI for event management

**After Implementation:**
- New "Share Event" tab in Admin Panel
- Admins can create, edit, delete, view events
- Events auto-expire based on `expires_at` timestamp
- Home Page Events Card automatically shows admin-shared events
- Full backward compatibility maintained
- Zero breaking changes to existing functionality

