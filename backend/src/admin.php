<?php 
// Admin dashboard and moderation tools
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

/**
 * Check admin access
 */
function requireAdmin() {
    $user = getUserFromJwt();
    if (!$user || !isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        exit;
    }
    return $user;
}

/**
 * Get dashboard statistics
 */
function getDashboardStats() {
    global $pdo;
    
    requireAdmin();
    $stats = [];

    // User stats
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM users");
    $stats['total_users'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM users WHERE created_at > UNIX_TIMESTAMP() - INTERVAL 1 DAY");
    $stats['new_users_today'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM users WHERE is_online = 1");
    $stats['online_users'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    // Post stats
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM posts");
    $stats['total_posts'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM posts WHERE created_at > UNIX_TIMESTAMP() - INTERVAL 1 DAY");
    $stats['new_posts_today'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM posts WHERE status = 'hidden'");
    $stats['hidden_posts'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    // Report stats
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM reports WHERE status = 'pending'");
    $stats['pending_reports'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    // Message stats
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM messages");
    $stats['total_messages'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM messages WHERE created_at > UNIX_TIMESTAMP() - INTERVAL 1 DAY");
    $stats['new_messages_today'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    // Group stats
    $stmt = $pdo->query("SELECT COUNT(*) AS total FROM groups");
    $stats['total_groups'] = $stmt->fetch(PDO::FETCH_ASSOC)['total'];

    header('Content-Type: application/json');
    echo json_encode($stats);
}

/**
 * Get all users with management options
 */
function getAllUsers($page = 1, $limit = 50) {
    global $pdo;
    requireAdmin();

    $offset = ($page - 1) * $limit;
    $limit = (int)$limit;
    $offset = (int)$offset;

    $stmt = $pdo->query("
        SELECT 
            u.id, u.email, u.display_name, u.avatar, u.role, u.reputation, 
            u.is_online, u.last_seen, u.email_verified, u.created_at,
            (SELECT COUNT(*) FROM posts WHERE author_id = u.id) AS posts_count,
            (SELECT COUNT(*) FROM comments WHERE user_id = u.id) AS comments_count,
            (SELECT COUNT(*) FROM reports WHERE reporter_id = u.id) AS reports_made,
            (SELECT COUNT(*) FROM reports r JOIN posts p ON r.post_id = p.id WHERE p.author_id = u.id) AS reports_received
        FROM users u
        ORDER BY u.created_at DESC
        LIMIT $limit OFFSET $offset
    ");
    $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($users);
}

/**
 * Update user role
 */
function updateUserRole($userId, $data) {
    global $pdo;
    requireAdmin();

    $role = $data['role'] ?? '';
    $validRoles = ['user', 'admin', 'moderator'];

    if (!in_array($role, $validRoles)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid role']);
        return;
    }

    $pdo->prepare("UPDATE users SET role = :role WHERE id = :id")
        ->execute([':role' => $role, ':id' => $userId]);

    echo json_encode(['success' => true]);
}

/**
 * Suspend/unsuspend user
 */
function suspendUser($userId, $data) {
    global $pdo;
    requireAdmin();

    $suspend = $data['suspend'] ?? true;
    $reason = $data['reason'] ?? 'Suspended by admin';

    if ($suspend) {
        $pdo->prepare("UPDATE posts SET status = 'hidden' WHERE author_id = :id")
            ->execute([':id' => $userId]);
        $pdo->prepare("UPDATE users SET is_online = 0 WHERE id = :id")
            ->execute([':id' => $userId]);
        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'suspension', :content, UNIX_TIMESTAMP())
        ")->execute([':uid' => $userId, ':content' => $reason]);
    } else {
        $pdo->prepare("UPDATE posts SET status = 'open' WHERE author_id = :id")
            ->execute([':id' => $userId]);
    }

    echo json_encode(['success' => true]);
}

/**
 * Delete user and all their content
 */
function deleteUser($userId) {
    global $pdo;
    requireAdmin();

    $pdo->prepare("DELETE FROM users WHERE id = :id")->execute([':id' => $userId]);
    echo json_encode(['success' => true]);
}

/**
 * Get all posts with moderation info
 */
function getAllPosts($page = 1, $limit = 50, $status = 'all') {
    global $pdo;
    requireAdmin();

    $offset = ($page - 1) * $limit;
    $limit = (int)$limit;
    $offset = (int)$offset;

    $whereClause = '';
    $params = [];

    if ($status !== 'all') {
        $whereClause = 'WHERE p.status = :status';
        $params[':status'] = $status;
    }

    $query = "
        SELECT 
            p.*, u.display_name AS author_name,
            (SELECT COUNT(*) FROM reports WHERE post_id = p.id) AS reports_count,
            (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
            (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count
        FROM posts p
        LEFT JOIN users u ON p.author_id = u.id
        {$whereClause}
        ORDER BY p.created_at DESC
        LIMIT $limit OFFSET $offset
    ";

    $stmt = $pdo->prepare($query);
    $stmt->execute($params);
    $posts = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($posts as &$post) {
        $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
    }

    header('Content-Type: application/json');
    echo json_encode($posts);
}

/**
 * Moderate post (hide/show/delete)
 */
function moderatePost($postId, $data) {
    global $pdo;
    requireAdmin();

    $action = $data['action'] ?? '';
    $reason = $data['reason'] ?? 'Moderated by admin';

    switch ($action) {
        case 'hide':
            $pdo->prepare("UPDATE posts SET status = 'hidden' WHERE id = :id")->execute([':id' => $postId]);
            break;
        case 'show':
            $pdo->prepare("UPDATE posts SET status = 'open' WHERE id = :id")->execute([':id' => $postId]);
            break;
        case 'delete':
            $pdo->prepare("DELETE FROM posts WHERE id = :id")->execute([':id' => $postId]);
            break;
        default:
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action']);
            return;
    }

    $stmt = $pdo->prepare("SELECT author_id FROM posts WHERE id = :id");
    $stmt->execute([':id' => $postId]);
    $post = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($post) {
        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'moderation', :content, UNIX_TIMESTAMP())
        ")->execute([
            ':uid' => $post['author_id'],
            ':content' => "Your post was {$action}ed: {$reason}"
        ]);
    }

    echo json_encode(['success' => true]);
}

/**
 * Send bulk announcement
 */
function sendBulkAnnouncement($data) {
    global $pdo;
    requireAdmin();

    $title = $data['title'] ?? '';
    $content = $data['content'] ?? '';
    $target = $data['target'] ?? 'all';

    if (!$title || !$content) {
        http_response_code(400);
        echo json_encode(['error' => 'Title and content required']);
        return;
    }

    $whereClause = '';
    if ($target === 'students') {
        $whereClause = "WHERE role = 'user'";
    } elseif ($target === 'admins') {
        $whereClause = "WHERE role IN ('admin', 'moderator')";
    }

    $stmt = $pdo->query("SELECT id FROM users {$whereClause}");
    $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($users as $user) {
        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'announcement', :content, UNIX_TIMESTAMP())
        ")->execute([':uid' => $user['id'], ':content' => "{$title}: {$content}"]);
    }

    echo json_encode(['success' => true, 'sent_to' => count($users)]);
}

/**
 * Get system activity logs
 */
function getActivityLogs($page = 1, $limit = 100) {
    global $pdo;
    requireAdmin();

    $offset = ($page - 1) * $limit;
    $activities = [];

    $stmt = $pdo->query("
        SELECT 'post' AS type, p.id, p.title AS content, u.display_name AS user_name, p.created_at
        FROM posts p LEFT JOIN users u ON p.author_id = u.id
        ORDER BY p.created_at DESC LIMIT 20
    ");
    $activities = array_merge($activities, $stmt->fetchAll(PDO::FETCH_ASSOC));

    $stmt = $pdo->query("
        SELECT 'report' AS type, r.id, r.reason AS content, u.display_name AS user_name, r.created_at
        FROM reports r LEFT JOIN users u ON r.reporter_id = u.id
        ORDER BY r.created_at DESC LIMIT 20
    ");
    $activities = array_merge($activities, $stmt->fetchAll(PDO::FETCH_ASSOC));

    $stmt = $pdo->query("
        SELECT 'registration' AS type, u.id, u.email AS content, u.display_name AS user_name, u.created_at
        FROM users u
        ORDER BY u.created_at DESC LIMIT 20
    ");
    $activities = array_merge($activities, $stmt->fetchAll(PDO::FETCH_ASSOC));

    usort($activities, fn($a, $b) => strtotime($b['created_at']) <=> strtotime($a['created_at']));
    $activities = array_slice($activities, $offset, $limit);

    header('Content-Type: application/json');
    echo json_encode($activities);
}

/**
 * Get analytics data
 */
function getAnalytics($period = '7d') {
    global $pdo;
    requireAdmin();

    $days = match($period) {
        '1d' => 1,
        '7d' => 7,
        '30d' => 30,
        default => 7
    };

    $analytics = [];

    // Daily user registrations
    $stmt = $pdo->prepare("
        SELECT DATE(created_at) AS date, COUNT(*) AS count
        FROM users
        WHERE created_at > UNIX_TIMESTAMP() - INTERVAL :days DAY
        GROUP BY DATE(created_at)
        ORDER BY date
    ");
    $stmt->execute([':days' => $days]);
    $analytics['user_registrations'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Daily posts
    $stmt = $pdo->prepare("
        SELECT DATE(created_at) AS date, COUNT(*) AS count
        FROM posts
        WHERE created_at > UNIX_TIMESTAMP() - INTERVAL :days DAY
        GROUP BY DATE(created_at)
        ORDER BY date
    ");
    $stmt->execute([':days' => $days]);
    $analytics['posts'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Daily messages
    $stmt = $pdo->prepare("
        SELECT DATE(created_at) AS date, COUNT(*) AS count
        FROM messages
        WHERE created_at > UNIX_TIMESTAMP() - INTERVAL :days DAY
        GROUP BY DATE(created_at)
        ORDER BY date
    ");
    $stmt->execute([':days' => $days]);
    $analytics['messages'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Popular categories
    $stmt = $pdo->query("
        SELECT category, COUNT(*) AS count
        FROM posts
        WHERE category IS NOT NULL AND category != ''
        GROUP BY category
        ORDER BY count DESC
        LIMIT 10
    ");
    $analytics['popular_categories'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Most active users
    $stmt = $pdo->query("
        SELECT u.display_name, u.reputation, 
               (SELECT COUNT(*) FROM posts WHERE author_id = u.id) AS posts_count,
               (SELECT COUNT(*) FROM comments WHERE user_id = u.id) AS comments_count
        FROM users u
        ORDER BY u.reputation DESC
        LIMIT 10
    ");
    $analytics['active_users'] = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($analytics);
}
