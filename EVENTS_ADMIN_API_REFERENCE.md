# Admin Event Sharing - Complete API Reference

## Base URL
```
http://localhost:8000/api
```

---

## Authentication

All admin endpoints require a valid JWT token in the `Authorization` header:

```
Authorization: Bearer {JWT_TOKEN}
```

Only users with roles `admin`, `moderator`, or `superadmin` can access these endpoints.

---

## Endpoints

### 1. Create Admin Event

Creates a new event that will be shared on the Home Page.

**Request**
```
POST /admin/events/create
Content-Type: application/json
Authorization: Bearer {JWT_TOKEN}
```

**Request Body**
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

**Parameters**
| Field | Type | Required | Notes |
|-------|------|----------|-------|
| title | string | Yes | Max 255 characters |
| description | string | No | Event details |
| event_date | number | Yes | Unix timestamp (seconds) |
| location | string | No | Event location |
| icon | string | No | Single emoji, default: 📌 |
| duration_hours | number | No | Hours until expiration, default: 24, max: 720 |

**Success Response (201 Created)**
```json
{
  "success": true,
  "id": 1,
  "message": "Event created and shared successfully"
}
```

**Error Responses**
```json
// 400 Bad Request - Missing required fields
{
  "error": "title and event_date are required"
}

// 400 Bad Request - Title too long
{
  "error": "title must be 255 characters or less"
}

// 401 Unauthorized - No JWT token
{
  "error": "Unauthorized"
}

// 403 Forbidden - Not admin
{
  "error": "Admin access required"
}

// 500 Server Error
{
  "error": "Failed to create event",
  "details": "..."
}
```

**Example cURL**
```bash
curl -X POST http://localhost:8000/api/admin/events/create \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Campus Orientation",
    "event_date": 1704067200,
    "location": "Main Hall",
    "icon": "📌",
    "duration_hours": 24
  }'
```

---

### 2. Get Admin Events

Retrieves a list of admin-created events with pagination and filtering.

**Request**
```
GET /admin/events/list?status=all&page=1&limit=20
Authorization: Bearer {JWT_TOKEN}
```

**Query Parameters**
| Parameter | Type | Default | Notes |
|-----------|------|---------|-------|
| status | string | all | Values: `all`, `active`, `expired` |
| page | number | 1 | Page number for pagination |
| limit | number | 20 | Results per page |

**Success Response (200 OK)**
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
      "expires_at": "2024-01-02 10:00:00",
      "is_expired": 0,
      "created_by": 5,
      "created_by_name": "Admin User",
      "created_at": "2024-01-01 10:00:00"
    }
  ],
  "total": 10,
  "page": 1,
  "limit": 20
}
```

**Error Responses**
```json
// 401 Unauthorized
{
  "error": "Unauthorized"
}

// 403 Forbidden
{
  "error": "Admin access required"
}

// 500 Server Error
{
  "error": "Failed to fetch events",
  "details": "..."
}
```

**Example cURL**
```bash
# Get all events
curl http://localhost:8000/api/admin/events/list \
  -H "Authorization: Bearer eyJhbGc..."

# Get only active events
curl "http://localhost:8000/api/admin/events/list?status=active" \
  -H "Authorization: Bearer eyJhbGc..."

# Get expired events with pagination
curl "http://localhost:8000/api/admin/events/list?status=expired&page=2&limit=10" \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### 3. Update Admin Event

Updates an existing event (only by creator or superadmin).

**Request**
```
PUT /admin/events/{id}
Content-Type: application/json
Authorization: Bearer {JWT_TOKEN}
```

**URL Parameters**
| Parameter | Type | Notes |
|-----------|------|-------|
| id | number | Event ID to update |

**Request Body**
```json
{
  "title": "Updated Title",
  "description": "Updated description",
  "event_date": 1704153600,
  "location": "New Location",
  "icon": "🎉",
  "duration_hours": 48
}
```

**Success Response (200 OK)**
```json
{
  "success": true,
  "message": "Event updated successfully"
}
```

**Error Responses**
```json
// 400 Bad Request
{
  "error": "title and event_date are required"
}

// 401 Unauthorized
{
  "error": "Unauthorized"
}

// 403 Forbidden
{
  "error": "Admin access required"
}

// 404 Not Found
{
  "error": "Event not found or you do not have permission to edit it"
}

// 500 Server Error
{
  "error": "Failed to update event",
  "details": "..."
}
```

**Example cURL**
```bash
curl -X PUT http://localhost:8000/api/admin/events/1 \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Updated Event",
    "event_date": 1704153600,
    "location": "New Location",
    "icon": "🎉",
    "duration_hours": 48
  }'
```

---

### 4. Delete Admin Event

Soft-deletes an event (marks as expired, preserves in database).

**Request**
```
DELETE /admin/events/{id}
Authorization: Bearer {JWT_TOKEN}
```

**URL Parameters**
| Parameter | Type | Notes |
|-----------|------|-------|
| id | number | Event ID to delete |

**Success Response (200 OK)**
```json
{
  "success": true,
  "message": "Event deleted successfully"
}
```

**Error Responses**
```json
// 401 Unauthorized
{
  "error": "Unauthorized"
}

// 403 Forbidden
{
  "error": "Admin access required"
}

// 404 Not Found
{
  "error": "Event not found or you do not have permission to delete it"
}

// 500 Server Error
{
  "error": "Failed to delete event",
  "details": "..."
}
```

**Example cURL**
```bash
curl -X DELETE http://localhost:8000/api/admin/events/1 \
  -H "Authorization: Bearer eyJhbGc..."
```

---

### 5. Get Upcoming Events (Public)

Retrieves non-expired events for display on Home Page. **No authentication required.**

**Request**
```
GET /events/upcoming
```

**Success Response (200 OK)**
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

**Behavior**
- Returns up to 5 events
- Only includes non-expired events (`is_expired = 0` AND `expires_at > NOW()`)
- Includes both admin-shared events and legacy events (if table exists)
- Sorted by `event_date ASC`

**Example cURL**
```bash
curl http://localhost:8000/api/events/upcoming
```

---

## Data Types & Formats

### Unix Timestamp
Event dates are stored and transmitted as Unix timestamps (seconds since epoch).

**Convert to Unix Timestamp:**
```javascript
// JavaScript
const timestamp = Math.floor(new Date('2024-01-01T10:00:00').getTime() / 1000);
// Result: 1704067200

// PHP
$timestamp = strtotime('2024-01-01 10:00:00');
// Result: 1704067200
```

**Convert from Unix Timestamp:**
```javascript
// JavaScript
const date = new Date(1704067200 * 1000);
// Result: Mon Jan 01 2024 10:00:00 GMT+0000

// PHP
$date = date('Y-m-d H:i:s', 1704067200);
// Result: 2024-01-01 10:00:00
```

### Emoji Icons
Single emoji character (or up to 2 bytes for multi-byte emojis).

**Common Event Icons:**
- 📌 Pin (default)
- 🎉 Party
- 🎓 Graduation
- 🏃 Sports
- 🎤 Performance
- 🍽️ Food/Dining
- 🎬 Movie/Entertainment
- 📚 Academic

---

## Status Codes

| Code | Meaning | Use Case |
|------|---------|----------|
| 200 | OK | Successful GET, PUT, DELETE |
| 201 | Created | Successful POST (event created) |
| 400 | Bad Request | Invalid input, missing required fields |
| 401 | Unauthorized | Missing or invalid JWT token |
| 403 | Forbidden | User lacks admin role |
| 404 | Not Found | Event doesn't exist or no permission |
| 500 | Server Error | Database or server error |

---

## Rate Limiting

No rate limiting currently implemented. Consider adding for production:
- 100 requests per minute per IP
- 1000 requests per hour per user

---

## Pagination

For `GET /admin/events/list`:
- Default page: 1
- Default limit: 20
- Max limit: 100

**Example:**
```
GET /admin/events/list?page=2&limit=10
```

Returns events 11-20.

---

## Filtering

**Status Filter Values:**
- `all`: All events (active + expired)
- `active`: Only non-expired events (`is_expired = 0` AND `expires_at > NOW()`)
- `expired`: Only expired events (`is_expired = 1` OR `expires_at <= NOW()`)

---

## Event Lifecycle

```
1. Create Event
   POST /admin/events/create
   ↓
2. Event Active
   - Appears in /events/upcoming
   - Visible in Home Page Events Card
   - Can be edited with PUT /admin/events/{id}
   ↓
3. Event Expires
   - Automatically filtered out when expires_at passes
   - Still visible in admin panel with "Expired" status
   - Can be deleted with DELETE /admin/events/{id}
   ↓
4. Event Deleted
   - is_expired flag set to 1
   - No longer appears in /events/upcoming
   - Preserved in database for audit trail
```

---

## Integration Example (JavaScript/React)

```javascript
import axios from 'axios';

const API_URL = 'http://localhost:8000/api';
const token = localStorage.getItem('miu_token');

// Create event
async function createEvent(eventData) {
  try {
    const response = await axios.post(
      `${API_URL}/admin/events/create`,
      eventData,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  } catch (error) {
    console.error('Failed to create event:', error.response.data);
    throw error;
  }
}

// Get events
async function getAdminEvents(status = 'all', page = 1) {
  try {
    const response = await axios.get(
      `${API_URL}/admin/events/list?status=${status}&page=${page}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  } catch (error) {
    console.error('Failed to fetch events:', error.response.data);
    throw error;
  }
}

// Update event
async function updateEvent(eventId, eventData) {
  try {
    const response = await axios.put(
      `${API_URL}/admin/events/${eventId}`,
      eventData,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  } catch (error) {
    console.error('Failed to update event:', error.response.data);
    throw error;
  }
}

// Delete event
async function deleteEvent(eventId) {
  try {
    const response = await axios.delete(
      `${API_URL}/admin/events/${eventId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  } catch (error) {
    console.error('Failed to delete event:', error.response.data);
    throw error;
  }
}

// Get upcoming events (public)
async function getUpcomingEvents() {
  try {
    const response = await axios.get(`${API_URL}/events/upcoming`);
    return response.data.events;
  } catch (error) {
    console.error('Failed to fetch upcoming events:', error);
    throw error;
  }
}
```

---

## Integration Example (PHP)

```php
<?php
$apiUrl = 'http://localhost:8000/api';
$token = $_SESSION['miu_token'] ?? null;

function makeRequest($method, $endpoint, $data = null) {
    global $apiUrl, $token;
    
    $url = $apiUrl . $endpoint;
    $headers = [
        'Content-Type: application/json',
        'Authorization: Bearer ' . $token
    ];
    
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    
    if ($data) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
    }
    
    $response = curl_exec($ch);
    curl_close($ch);
    
    return json_decode($response, true);
}

// Create event
$eventData = [
    'title' => 'Campus Event',
    'event_date' => time() + 86400,
    'location' => 'Main Hall',
    'icon' => '🎉',
    'duration_hours' => 24
];
$result = makeRequest('POST', '/admin/events/create', $eventData);

// Get events
$events = makeRequest('GET', '/admin/events/list?status=active');

// Update event
$updated = makeRequest('PUT', '/admin/events/1', $eventData);

// Delete event
$deleted = makeRequest('DELETE', '/admin/events/1');

// Get upcoming events (public)
$upcoming = makeRequest('GET', '/events/upcoming');
?>
```

---

## Troubleshooting

### 401 Unauthorized
- Verify JWT token is valid and not expired
- Check token is included in Authorization header
- Format: `Authorization: Bearer {TOKEN}`

### 403 Forbidden
- Verify user has admin role
- Check user role in database: `SELECT role FROM users WHERE id = ?`

### 404 Not Found
- Verify event ID exists
- Check event hasn't been deleted
- Verify user has permission to edit (creator or superadmin)

### 400 Bad Request
- Verify all required fields are present
- Check title is ≤ 255 characters
- Verify event_date is valid Unix timestamp
- Check duration_hours is 1-720

### 500 Server Error
- Check server logs for details
- Verify database connection
- Check table `admin_shared_events` exists

---

## Changelog

### v1.0 (Initial Release)
- Create admin events
- List admin events with pagination
- Update admin events
- Delete admin events (soft-delete)
- Auto-expiration filtering
- Integration with Home Page Events Card

