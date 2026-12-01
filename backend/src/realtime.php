<?php
// Simple SSE-based realtime system (Phase 2)
// - publishEvent($type, $payload, $target_user_id = null)
// - streamEvents()  -> SSE endpoint

global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/ProductionJWT.php';

use MiuHub\ProductionJWT;

function publishEvent(string $type, array $payload, ?int $target_user_id = null) {
    global $pdo;
    $stmt = $pdo->prepare("INSERT INTO realtime_events (type, payload, target_user_id, created_at) VALUES (:type, :payload, :target_user_id, NOW())");
    $stmt->execute([
        ':type' => $type,
        ':payload' => json_encode($payload, JSON_UNESCAPED_UNICODE),
        ':target_user_id' => $target_user_id
    ]);
    return $pdo->lastInsertId();
}

function streamEvents() {
    global $pdo;
    // SSE cannot send headers, so the access token arrives as ?token=. Always signature-verified.
    $token = $_GET['token'] ?? null;
    $user = $token ? ProductionJWT::userFromToken($token) : getUserFromJwt();

    if (!$user) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        exit;
    }

    // Setup SSE headers
    header('Content-Type: text/event-stream');
    header('Cache-Control: no-cache');
    header('Connection: keep-alive');
    @ob_end_flush();
    @ob_implicit_flush(1);
    ignore_user_abort(false);
    set_time_limit(0);

    $userId = (int)$user['id'];

    // Register connection
    $connId = bin2hex(random_bytes(16));
    $pdo->prepare("INSERT INTO realtime_connections (id, user_id, created_at) VALUES (:id, :uid, NOW())")->execute([':id' => $connId, ':uid' => $userId]);

    // Mark user online (best-effort, don't fail on error)
    try {
        $pdo->prepare("UPDATE users SET is_online = 1, last_seen = NOW() WHERE id = :id")->execute([':id' => $userId]);
    } catch (PDOException $e) { }

    // Broadcast presence online
    $presencePayload = ['user_id' => $userId, 'status' => 'online', 'updated_at' => date('Y-m-d H:i:s')];
    publishEvent('presence:update', $presencePayload, null);

    $lastId = 0;
    // Optional: start from param
    if (isset($_GET['since_id'])) $lastId = (int)$_GET['since_id'];

    // Main loop: poll for new realtime_events targeted to all or to this user
    while (!connection_aborted()) {
        try {
            $stmt = $pdo->prepare("SELECT * FROM realtime_events WHERE id > :last_id AND (target_user_id IS NULL OR target_user_id = :uid) ORDER BY id ASC LIMIT 50");
            $stmt->execute([':last_id' => $lastId, ':uid' => $userId]);
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($rows as $row) {
                $lastId = max($lastId, (int)$row['id']);
                $type = $row['type'];
                $payload = $row['payload'];
                // SSE event name: use type
                echo "event: {$type}\n";
                echo "data: {$payload}\n\n";
                @ob_flush();
                @flush();
            }

            // heartbeat
            echo ": heartbeat\n\n";
            @ob_flush();
            @flush();

            // cleanup old events (keep latest 1000) - optional
            $pdo->prepare("DELETE FROM realtime_events WHERE created_at < (NOW() - INTERVAL 1 DAY)")->execute();

            usleep(300000); // 300ms
        } catch (Exception $e) {
            // emit an error event
            echo "event: error\n";
            echo "data: " . json_encode(['message' => $e->getMessage()]) . "\n\n";
            @ob_flush();
            @flush();
            sleep(1);
        }
    }

    // Connection aborted: cleanup
    try {
        $pdo->prepare("DELETE FROM realtime_connections WHERE id = :id")->execute([':id' => $connId]);

        // If no other active connections for this user, mark offline and broadcast
        $stmt = $pdo->prepare("SELECT COUNT(*) as c FROM realtime_connections WHERE user_id = :uid");
        $stmt->execute([':uid' => $userId]);
        $count = (int)$stmt->fetch(PDO::FETCH_ASSOC)['c'];
        if ($count === 0) {
            try {
                $pdo->prepare("UPDATE users SET is_online = 0, last_seen = NOW() WHERE id = :id")->execute([':id' => $userId]);
            } catch (PDOException $e) {}

            $presencePayload = ['user_id' => $userId, 'status' => 'offline', 'updated_at' => date('Y-m-d H:i:s')];
            publishEvent('presence:update', $presencePayload, null);
        }
    } catch (Throwable $e) {
        // ignore
    }

    exit;
}

?>