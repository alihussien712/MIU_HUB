<?php
// Events endpoints
global $pdo;
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth_jwt.php';

function eventsTableExists(): bool {
    global $pdo;
    static $exists = null;
    if ($exists !== null) {
        return $exists;
    }

    try {
        $tables = $pdo->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
        $exists = in_array('events', $tables, true);
    } catch (Throwable $e) {
        $exists = false;
    }

    return $exists;
}

/**
 * Return upcoming events (from both legacy events table and admin_shared_events)
 * Filters out expired events automatically
 */
function getUpcomingEvents() {
    global $pdo;

    $events = [];
    try {
        // Fetch from admin_shared_events (non-expired)
        $stmt = $pdo->query("
            SELECT id, title, description, event_date, location, icon 
            FROM admin_shared_events 
            WHERE is_expired = 0 AND (expires_at IS NULL OR expires_at > NOW())
            ORDER BY event_date ASC 
            LIMIT 5
        ");
        $events = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Also fetch from legacy events table if it exists
        if (eventsTableExists()) {
            $stmt = $pdo->query("
                SELECT id, title, description, event_date, location, icon 
                FROM events 
                ORDER BY event_date ASC 
                LIMIT 5
            ");
            $legacyEvents = $stmt->fetchAll(PDO::FETCH_ASSOC);
            $events = array_merge($events, $legacyEvents);
        }
        
        // Sort by event_date and limit to 5
        usort($events, function($a, $b) {
            return ($a['event_date'] ?? 0) <=> ($b['event_date'] ?? 0);
        });
        $events = array_slice($events, 0, 5);
    } catch (Throwable $e) {
        // Ignore DB-level issues
    }

    echo json_encode([
        'success' => true,
        'events' => array_map(static function ($event) {
            return [
                'id' => $event['id'] ?? null,
                'title' => $event['title'] ?? 'Untitled Event',
                'description' => $event['description'] ?? '',
                'event_date' => $event['event_date'] ?? null,
                'location' => $event['location'] ?? '',
                'icon' => $event['icon'] ?? '📌'
            ];
        }, $events)
    ]);
}

/**
 * Create event (legacy - kept for backward compatibility)
 */
function createEvent($data) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (!isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    if (!eventsTableExists()) {
        http_response_code(501);
        echo json_encode(['error' => 'Events storage is not configured']);
        return;
    }

    $title = trim($data['title'] ?? '');
    $eventDate = trim($data['event_date'] ?? '');
    $description = trim($data['description'] ?? '');
    $location = trim($data['location'] ?? '');
    $icon = trim($data['icon'] ?? '');

    if ($title === '' || $eventDate === '') {
        http_response_code(422);
        echo json_encode(['error' => 'title and event_date are required']);
        return;
    }

    try {
        $stmt = $pdo->prepare("
            INSERT INTO events (title, description, event_date, location, icon, created_at)
            VALUES (:title, :description, :event_date, :location, :icon, UNIX_TIMESTAMP())
        ");
        $stmt->execute([
            ':title' => $title,
            ':description' => $description,
            ':event_date' => $eventDate,
            ':location' => $location,
            ':icon' => $icon !== '' ? $icon : null
        ]);

        http_response_code(201);
        echo json_encode(['success' => true, 'id' => $pdo->lastInsertId()]);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to create event', 'details' => $e->getMessage()]);
    }
}

/**
 * Create admin-shared event (new endpoint)
 * Event expires when event_date and time arrives
 */
function createAdminEvent($data) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (!isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    $title = trim($data['title'] ?? '');
    $eventDate = intval($data['event_date'] ?? 0);
    $description = trim($data['description'] ?? '');
    $location = trim($data['location'] ?? '');
    $icon = trim($data['icon'] ?? '📌');

    if ($title === '' || $eventDate === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'title and event_date are required']);
        return;
    }

    if (strlen($title) > 255) {
        http_response_code(400);
        echo json_encode(['error' => 'title must be 255 characters or less']);
        return;
    }

    try {
        // Event expires at the event_date time (when event occurs)
        $expiresAt = date('Y-m-d H:i:s', $eventDate);
        
        $stmt = $pdo->prepare("
            INSERT INTO admin_shared_events 
            (title, description, event_date, location, icon, created_by, expires_at, is_expired, created_at)
            VALUES (:title, :description, :event_date, :location, :icon, :created_by, :expires_at, 0, NOW())
        ");
        $stmt->execute([
            ':title' => $title,
            ':description' => $description,
            ':event_date' => $eventDate,
            ':location' => $location,
            ':icon' => $icon,
            ':created_by' => $user['id'],
            ':expires_at' => $expiresAt
        ]);

        http_response_code(201);
        echo json_encode([
            'success' => true,
            'id' => $pdo->lastInsertId(),
            'message' => 'Event created and shared successfully'
        ]);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to create event', 'details' => $e->getMessage()]);
    }
}

/**
 * Get all admin-shared events (with pagination)
 */
function getAdminEvents() {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (!isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    $status = $_GET['status'] ?? 'all';
    $page = intval($_GET['page'] ?? 1);
    $limit = intval($_GET['limit'] ?? 20);
    $offset = ($page - 1) * $limit;

    try {
        $whereClause = '';
        if ($status === 'active') {
            $whereClause = 'WHERE is_expired = 0 AND (expires_at IS NULL OR expires_at > NOW())';
        } elseif ($status === 'expired') {
            $whereClause = 'WHERE is_expired = 1 OR (expires_at IS NOT NULL AND expires_at <= NOW())';
        }

        $countStmt = $pdo->query("SELECT COUNT(*) as total FROM admin_shared_events $whereClause");
        $total = $countStmt->fetch(PDO::FETCH_ASSOC)['total'];

        $stmt = $pdo->query("
            SELECT 
                e.id, e.title, e.description, e.event_date, e.location, e.icon,
                e.expires_at, e.is_expired, e.created_at, e.created_by,
                u.display_name as created_by_name
            FROM admin_shared_events e
            LEFT JOIN users u ON e.created_by = u.id
            $whereClause
            ORDER BY e.event_date ASC
            LIMIT $limit OFFSET $offset
        ");
        $events = $stmt->fetchAll(PDO::FETCH_ASSOC);

        echo json_encode([
            'success' => true,
            'events' => $events,
            'total' => $total,
            'page' => $page,
            'limit' => $limit
        ]);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to fetch events', 'details' => $e->getMessage()]);
    }
}

/**
 * Update admin-shared event
 * Event expires when event_date and time arrives
 */
function updateAdminEvent($eventId, $data) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (!isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    $eventId = intval($eventId);
    $title = trim($data['title'] ?? '');
    $eventDate = intval($data['event_date'] ?? 0);
    $description = trim($data['description'] ?? '');
    $location = trim($data['location'] ?? '');
    $icon = trim($data['icon'] ?? '📌');

    if ($title === '' || $eventDate === 0) {
        http_response_code(400);
        echo json_encode(['error' => 'title and event_date are required']);
        return;
    }

    try {
        // Event expires at the event_date time (when event occurs)
        $expiresAt = date('Y-m-d H:i:s', $eventDate);

        $stmt = $pdo->prepare("
            UPDATE admin_shared_events 
            SET title = :title, description = :description, event_date = :event_date,
                location = :location, icon = :icon, expires_at = :expires_at
            WHERE id = :id AND created_by = :created_by
        ");
        $stmt->execute([
            ':title' => $title,
            ':description' => $description,
            ':event_date' => $eventDate,
            ':location' => $location,
            ':icon' => $icon,
            ':expires_at' => $expiresAt,
            ':id' => $eventId,
            ':created_by' => $user['id']
        ]);

        if ($stmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['error' => 'Event not found or you do not have permission to edit it']);
            return;
        }

        echo json_encode(['success' => true, 'message' => 'Event updated successfully']);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to update event', 'details' => $e->getMessage()]);
    }
}

/**
 * Delete admin-shared event (soft delete)
 */
function deleteAdminEvent($eventId) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (!isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    $eventId = intval($eventId);

    try {
        $stmt = $pdo->prepare("
            UPDATE admin_shared_events 
            SET is_expired = 1
            WHERE id = :id AND created_by = :created_by
        ");
        $stmt->execute([
            ':id' => $eventId,
            ':created_by' => $user['id']
        ]);

        if ($stmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['error' => 'Event not found or you do not have permission to delete it']);
            return;
        }

        echo json_encode(['success' => true, 'message' => 'Event deleted successfully']);
    } catch (Throwable $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to delete event', 'details' => $e->getMessage()]);
    }
}
