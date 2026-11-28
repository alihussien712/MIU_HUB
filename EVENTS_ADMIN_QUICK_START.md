# Admin Event Sharing - Quick Start Guide

## For Developers

### Quick Setup

1. **Database** - Auto-created on first run
   - Table `admin_shared_events` created by `db.php` init function
   - No manual SQL needed

2. **Backend** - Already implemented
   - File: `backend/src/events.php` - Event functions
   - File: `backend/public/index.php` - Routes added
   - All endpoints ready to use

3. **Frontend** - Already implemented
   - File: `frontend/src/pages/AdminDashboard.jsx` - UI complete
   - New "Share Events" tab in Admin Panel
   - All state management and API calls ready

### Testing Locally

```bash
# 1. Start your dev server (if not running)
# Backend: http://localhost:8000/api
# Frontend: http://localhost:5173

# 2. Log in as admin user

# 3. Go to Admin Dashboard → Share Events tab

# 4. Create a test event:
#    - Title: "Test Event"
#    - Date: Tomorrow at 10:00 AM
#    - Duration: 24 hours
#    - Location: "Test Location"
#    - Icon: 🎉

# 5. Verify event appears in Home Page Events Card

# 6. Wait for expiration time and verify event disappears
```

---

## For Admins

### Creating an Event

1. Open Admin Dashboard
2. Click "Share Events" tab
3. Click "Create Event" button
4. Fill in form:
   - **Title** (required): Event name
   - **Description**: Event details
   - **Date & Time** (required): When event occurs
   - **Duration**: How long until event expires (hours)
   - **Location**: Where event happens
   - **Icon**: Emoji to represent event
5. Click "Create Event"
6. Event appears in Home Page Events Card

### Managing Events

**View All Events:**
- Click "All Events" filter to see all events (active + expired)

**View Active Events:**
- Click "Active" filter to see only non-expired events

**View Expired Events:**
- Click "Expired" filter to see only expired/deleted events

**Edit Event:**
- Click "Edit" button on event card
- Modify form fields
- Click "Update Event"

**Delete Event:**
- Click "Delete" button on event card
- Confirm deletion
- Event marked as expired (soft-deleted)

**Refresh List:**
- Click "Refresh" button to reload events from server

---

## API Reference (For Developers)

### Create Event
```
POST /admin/events/create
Authorization: Bearer {JWT_TOKEN}

{
  "title": "Event Name",
  "event_date": 1704067200,
  "description": "Details",
  "location": "Location",
  "icon": "📌",
  "duration_hours": 24
}
```

### Get Events
```
GET /admin/events/list?status=all&page=1&limit=20
Authorization: Bearer {JWT_TOKEN}
```

### Update Event
```
PUT /admin/events/{id}
Authorization: Bearer {JWT_TOKEN}

{same request body as create}
```

### Delete Event
```
DELETE /admin/events/{id}
Authorization: Bearer {JWT_TOKEN}
```

### Get Upcoming Events (Public)
```
GET /events/upcoming
(No auth required)
```

---

## Key Features

✅ **Admin-Only Access** - Only admins can create/manage events  
✅ **Auto-Expiration** - Events disappear after specified duration  
✅ **Soft-Delete** - Events preserved in database for audit trail  
✅ **Real-Time Display** - Events appear immediately in Home Page  
✅ **Status Filtering** - View all, active, or expired events  
✅ **Full CRUD** - Create, read, update, delete operations  
✅ **Backward Compatible** - Works alongside legacy events  

---

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| Event not appearing in Home Page | Check expiration time hasn't passed |
| Admin Events tab not loading | Verify you're logged in as admin |
| Form validation error | Ensure title and date are filled |
| Event won't delete | Try refreshing the page |
| Expired events still showing | Click "Expired" filter to see them |

---

## File Locations

```
backend/
├── src/
│   ├── db.php (admin_shared_events table)
│   └── events.php (event functions)
└── public/
    └── index.php (routes)

frontend/
└── src/
    └── pages/
        └── AdminDashboard.jsx (UI)
```

---

## What's New

### Database
- `admin_shared_events` table with 10 columns
- Indexes for fast filtering
- Soft-delete support

### API Endpoints
- POST /admin/events/create
- GET /admin/events/list
- PUT /admin/events/{id}
- DELETE /admin/events/{id}
- GET /events/upcoming (modified)

### Admin Panel
- New "Share Events" tab
- Event creation form
- Event list with edit/delete
- Status filtering
- Pagination support

### Home Page
- Auto-includes admin events
- No code changes needed
- Automatic expiration filtering

