<?php
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/ProductionJWT.php';
require_once __DIR__ . '/db.php';

use MiuHub\ProductionJWT;

/**
 * Get current authenticated user
 */
function currentUser() {
    global $pdo;
    
    // Identity comes ONLY from a verified JWT. (The old X-User-Email fallback allowed impersonation.)
    return getUserFromJwt();
}

/**
 * Get recent conversations for the current user
 */
function getConversations() {
    global $pdo;
    $user = currentUser();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Authentication required']);
        return;
    }

    $stmt = $pdo->prepare("
        SELECT 
            m.*,
            u_from.display_name AS from_name,
            u_from.avatar AS from_avatar,
            u_to.display_name AS to_name,
            u_to.avatar AS to_avatar,
            CASE 
                WHEN m.from_user = :me1 THEN m.to_user
                ELSE m.from_user
            END AS other_user_id,
            CASE
                WHEN m.from_user = :me4 THEN u_to.avatar
                ELSE u_from.avatar
            END AS other_user_avatar,
            m.created_at AS last_message_time
        FROM messages m
        LEFT JOIN users u_from ON m.from_user = u_from.id
        LEFT JOIN users u_to ON m.to_user = u_to.id
        WHERE m.id IN (
            SELECT MAX(id) 
            FROM messages 
            WHERE from_user = :me2 OR to_user = :me3
            GROUP BY LEAST(from_user, to_user), GREATEST(from_user, to_user)
        )
        ORDER BY m.created_at DESC
    ");
    $stmt->execute([
        ':me1' => $user['id'],
        ':me2' => $user['id'],
        ':me3' => $user['id'],
        ':me4' => $user['id']
    ]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($rows);
}

/**
 * Get full message thread between current user and another user
 */
function getThread($otherId) {
    global $pdo;
    $user = currentUser();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Authentication required']);
        return;
    }

    $stmt = $pdo->prepare("
        SELECT m.*, u_from.display_name AS from_name, u_to.display_name AS to_name
        FROM messages m
        LEFT JOIN users u_from ON m.from_user = u_from.id
        LEFT JOIN users u_to   ON m.to_user   = u_to.id
        WHERE (m.from_user = :me1 AND m.to_user = :other1)
           OR (m.from_user = :other2 AND m.to_user = :me2)
        ORDER BY m.created_at ASC, m.id ASC
        LIMIT 500
    ");
    $stmt->execute([
        ':me1' => $user['id'],
        ':other1' => $otherId,
        ':other2' => $otherId,
        ':me2' => $user['id']
    ]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($rows);
}

/**
 * Send a message to another user
 */
function sendMessage($data) {
    global $pdo;
    $user = currentUser();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Authentication required']);
        return;
    }

    $to_user = $data['to_user'] ?? null;
    $content = trim($data['content'] ?? '');

    if (!$to_user || $content === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Missing to_user or content']);
        return;
    }

    // Check if recipient is suspended
    $recipientCheck = $pdo->prepare("SELECT account_status, suspension_reason FROM users WHERE id = :id LIMIT 1");
    $recipientCheck->execute([':id' => $to_user]);
    $recipient = $recipientCheck->fetch(PDO::FETCH_ASSOC);
    
    if (!$recipient) {
        http_response_code(404);
        echo json_encode(['error' => 'Recipient not found']);
        return;
    }
    
    if (($recipient['account_status'] ?? 'active') === 'suspended') {
        http_response_code(403);
        echo json_encode([
            'error' => 'Cannot send message to suspended user',
            'reason' => $recipient['suspension_reason'] ?? 'This user account has been suspended'
        ]);
        return;
    }

    $stmt = $pdo->prepare("
        INSERT INTO messages (from_user, to_user, content, is_read, created_at)
        VALUES (:from_user, :to_user, :content, 0, UNIX_TIMESTAMP())
    ");
    $stmt->execute([
        ':from_user' => $user['id'],
        ':to_user'   => $to_user,
        ':content'   => $content
    ]);

    $messageId = $pdo->lastInsertId();

    $msgStmt = $pdo->prepare("
        SELECT m.*, u_from.display_name AS from_name, u_to.display_name AS to_name
        FROM messages m
        LEFT JOIN users u_from ON m.from_user = u_from.id
        LEFT JOIN users u_to   ON m.to_user   = u_to.id
        WHERE m.id = :message_id
    ");
    $msgStmt->execute([':message_id' => $messageId]);
    $newMessage = $msgStmt->fetch(PDO::FETCH_ASSOC);

    // Notify Node realtime server (best-effort, authenticated with shared secret)
    realtime_post('/notify', ['message' => $newMessage]);

    header('Content-Type: application/json');
    echo json_encode(['success' => true, 'message_id' => $messageId]);
}

/**
 * Mark messages as read
 */
function markMessagesAsRead($data) {
    global $pdo;
    $user = currentUser();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $messageIds = $data['message_ids'] ?? [];
    $otherId = $data['other_user_id'] ?? null;

    if ($otherId) {
        $pdo->prepare("
            UPDATE messages
            SET is_read = 1
            WHERE from_user = :from_user AND to_user = :to_user AND is_read = 0
        ")->execute([':from_user' => $otherId, ':to_user' => $user['id']]);
    } elseif (!empty($messageIds)) {
        $placeholders = str_repeat('?,', count($messageIds) - 1) . '?';
        $params = array_merge($messageIds, [$user['id']]);
        $pdo->prepare("UPDATE messages SET is_read = 1 WHERE id IN ($placeholders) AND to_user = ?")
            ->execute($params);
    }

    echo json_encode(['success' => true]);
}

/**
 * Get unread message count for the current user
 */
function getUnreadCount() {
    global $pdo;
    $user = currentUser();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $stmt = $pdo->prepare("
        SELECT COUNT(*) AS count
        FROM messages
        WHERE to_user = :user_id AND is_read = 0
    ");
    $stmt->execute([':user_id' => $user['id']]);
    $count = $stmt->fetch(PDO::FETCH_ASSOC)['count'];

    echo json_encode(['unread_count' => (int)$count]);
}

/**
 * Server-Sent Events (SSE) stream for new messages
 */
function streamMessages() {
    global $pdo;

    // Verified access token (SSE cannot set headers, so it arrives as ?token=)
    $token = $_GET['token'] ?? null;
    $user = $token ? ProductionJWT::userFromToken($token) : currentUser();

    if (!$user) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    header('Content-Type: text/event-stream');
    header('Cache-Control: no-cache');
    header('Connection: keep-alive');
    @ob_end_flush();
    @ob_implicit_flush(1);
    ignore_user_abort(true);
    set_time_limit(0);

    $sinceId = 0;
    if (isset($_GET['since_id'])) $sinceId = (int)$_GET['since_id'];
    if (isset($_SERVER['HTTP_LAST_EVENT_ID'])) $sinceId = max($sinceId, (int)$_SERVER['HTTP_LAST_EVENT_ID']);

    $loops = 0;
    $checkInterval = 0.5;

    while (!connection_aborted() && $loops < 7200) {
        $stmt = $pdo->prepare("\n            SELECT m.*, u_from.display_name AS from_name, u_to.display_name AS to_name\n            FROM messages m\n            LEFT JOIN users u_from ON m.from_user = u_from.id\n            LEFT JOIN users u_to   ON m.to_user   = u_to.id\n            WHERE (m.from_user = :uid1 OR m.to_user = :uid2)\n              AND m.id > :since_id\n            ORDER BY m.id ASC\n        ");
        $stmt->execute([':uid1' => $user['id'], ':uid2' => $user['id'], ':since_id' => $sinceId]);
        $newMessages = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($newMessages as $msg) {
            if ($msg['id'] > $sinceId) {
                $sinceId = $msg['id'];
                echo "data: " . json_encode($msg) . "\n\n";
                @ob_flush();
                @flush();
            }
        }

        echo ": heartbeat\n\n";
        @ob_flush();
        @flush();
        usleep(250000);
        $loops++;
    }
}
