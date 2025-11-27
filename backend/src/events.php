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
 * Return upcoming events.
 */
function getUpcomingEvents() {
    global $pdo;

    $events = [];
    try {
        if (eventsTableExists()) {
            $stmt = $pdo->query("SELECT id, title, description, event_date, location, icon FROM events ORDER BY event_date ASC LIMIT 5");
            $events = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }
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
 * Create event (admin only)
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
