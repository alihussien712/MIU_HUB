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
 * Get all users with management options and proper filtering
 */
function getAllUsers($page = 1, $limit = 50) {
    global $pdo;
    $admin = requireAdmin();

    $offset = ($page - 1) * $limit;
    $limit = (int)$limit;
    $offset = (int)$offset;
    $adminId = (int)$admin['id'];

    $stmt = $pdo->prepare("
        SELECT 
            u.id, u.email, u.display_name, u.username, u.avatar, u.role, u.reputation, 
            u.is_online, u.last_seen, u.email_verified, u.created_at,
            u.account_status, u.suspended_at, u.suspension_reason,
            (SELECT COUNT(*) FROM posts WHERE author_id = u.id) AS posts_count,
            (SELECT COUNT(*) FROM comments WHERE user_id = u.id) AS comments_count,
            (SELECT COUNT(*) FROM reports WHERE reporter_id = u.id) AS reports_made,
            (SELECT COUNT(*) FROM reports r JOIN posts p ON r.post_id = p.id WHERE p.author_id = u.id) AS reports_received
        FROM users u
        WHERE u.id != :admin_id
        ORDER BY 
            CASE WHEN u.role = 'superadmin' THEN 1 ELSE 2 END,
            u.created_at DESC
        LIMIT :limit OFFSET :offset
    ");
    $stmt->bindValue(':admin_id', $adminId, PDO::PARAM_INT);
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();
    $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($users);
}

/**
 * Update user role with security checks
 */
function updateUserRole($userId, $data) {
    global $pdo;
    $admin = requireAdmin();

    $userId = (int)$userId;
    $newRole = $data['role'] ?? '';
    $validRoles = ['user', 'moderator', 'superadmin'];

    if (!in_array($newRole, $validRoles)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid role']);
        return;
    }

    // Check if admin can change roles
    if (!canChangeRoles($admin)) {
        http_response_code(403);
        echo json_encode(['error' => 'Only super admins can change roles']);
        return;
    }

    try {
        // Get target user
        $stmt = $pdo->prepare("SELECT id, role, display_name FROM users WHERE id = :id");
        $stmt->execute([':id' => $userId]);
        $targetUser = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$targetUser) {
            http_response_code(404);
            echo json_encode(['error' => 'User not found']);
            return;
        }

        // Check if admin can manage this user
        if (!canManageUser($admin, $targetUser)) {
            http_response_code(403);
            echo json_encode(['error' => 'Cannot manage this user']);
            return;
        }

        $oldRole = $targetUser['role'];
        
        if ($oldRole === $newRole) {
            http_response_code(400);
            echo json_encode(['error' => 'User already has this role']);
            return;
        }

        $pdo->beginTransaction();

        // Update user role
        $pdo->prepare("UPDATE users SET role = :role WHERE id = :id")
            ->execute([':role' => $newRole, ':id' => $userId]);

        // Log the action
        $pdo->prepare("
            INSERT INTO admin_user_actions (admin_id, user_id, action, old_role, new_role, reason, created_at)
            VALUES (:admin_id, :user_id, 'role_change', :old_role, :new_role, :reason, NOW())
        ")->execute([
            ':admin_id' => $admin['id'],
            ':user_id' => $userId,
            ':old_role' => $oldRole,
            ':new_role' => $newRole,
            ':reason' => "Role changed from {$oldRole} to {$newRole}"
        ]);

        // Notify user
        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'role_change', :content, CURRENT_TIMESTAMP)
        ")->execute([
            ':uid' => $userId, 
            ':content' => "Your role has been changed from {$oldRole} to {$newRole}"
        ]);

        $pdo->commit();

        // Send real-time notification
        sendAdminNotification('role_change', $userId, $admin['id'], [
            'old_role' => $oldRole,
            'new_role' => $newRole,
            'user_name' => $targetUser['display_name']
        ]);

        header('Content-Type: application/json');
        echo json_encode([
            'success' => true, 
            'message' => 'Role updated successfully',
            'old_role' => $oldRole,
            'new_role' => $newRole
        ]);
    } catch (PDOException $e) {
        $pdo->rollBack();
        error_log("Role update error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to update role']);
    }
}

/**
 * Suspend user with enhanced security checks
 */
function suspendUserAccount($userId, $data) {
    global $pdo;
    $admin = requireAdmin();

    $userId = (int)$userId;
    $reason = trim($data['reason'] ?? 'No reason provided');

    if (empty($reason)) {
        http_response_code(400);
        echo json_encode(['error' => 'Suspension reason is required']);
        return;
    }

    if (strlen($reason) > 255) {
        http_response_code(400);
        echo json_encode(['error' => 'Reason must be 255 characters or less']);
        return;
    }

    try {
        // Get target user
        $stmt = $pdo->prepare("SELECT id, account_status, role, display_name FROM users WHERE id = :id");
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            http_response_code(404);
            echo json_encode(['error' => 'User not found']);
            return;
        }

        // Check if admin can manage this user
        if (!canManageUser($admin, $user)) {
            http_response_code(403);
            echo json_encode(['error' => 'Cannot manage this user']);
            return;
        }

        if ($user['account_status'] === 'suspended') {
            http_response_code(400);
            echo json_encode(['error' => 'User is already suspended']);
            return;
        }

        $pdo->beginTransaction();

        $pdo->prepare("
            UPDATE users 
            SET account_status = 'suspended', suspended_at = NOW(), suspension_reason = :reason, is_online = 0
            WHERE id = :id
        ")->execute([':id' => $userId, ':reason' => $reason]);

        $pdo->prepare("UPDATE posts SET status = 'hidden' WHERE author_id = :id")
            ->execute([':id' => $userId]);

        $pdo->prepare("
            INSERT INTO admin_user_actions (admin_id, user_id, action, reason, created_at)
            VALUES (:admin_id, :user_id, 'suspend', :reason, NOW())
        ")->execute([
            ':admin_id' => $admin['id'],
            ':user_id' => $userId,
            ':reason' => $reason
        ]);

        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'suspension', :content, CURRENT_TIMESTAMP)
        ")->execute([':uid' => $userId, ':content' => "Your account has been suspended. Reason: {$reason}"]);

        $pdo->commit();

        // Send real-time notification
        sendAdminNotification('suspend', $userId, $admin['id'], [
            'reason' => $reason,
            'user_name' => $user['display_name']
        ]);

        header('Content-Type: application/json');
        echo json_encode(['success' => true, 'message' => 'User suspended successfully']);
    } catch (PDOException $e) {
        $pdo->rollBack();
        error_log("Suspend user error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to suspend user']);
    }
}

/**
 * Reinstate suspended user with enhanced security
 */
function reinstateUserAccount($userId, $data) {
    global $pdo;
    $admin = requireAdmin();

    $userId = (int)$userId;

    try {
        // Get target user
        $stmt = $pdo->prepare("SELECT id, account_status, role, display_name FROM users WHERE id = :id");
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            http_response_code(404);
            echo json_encode(['error' => 'User not found']);
            return;
        }

        // Check if admin can manage this user
        if (!canManageUser($admin, $user)) {
            http_response_code(403);
            echo json_encode(['error' => 'Cannot manage this user']);
            return;
        }

        if ($user['account_status'] === 'active') {
            http_response_code(400);
            echo json_encode(['error' => 'User is already active']);
            return;
        }

        $pdo->beginTransaction();

        $pdo->prepare("
            UPDATE users 
            SET account_status = 'active', suspended_at = NULL, suspension_reason = NULL
            WHERE id = :id
        ")->execute([':id' => $userId]);

        $pdo->prepare("UPDATE posts SET status = 'open' WHERE author_id = :id")
            ->execute([':id' => $userId]);

        $pdo->prepare("
            INSERT INTO admin_user_actions (admin_id, user_id, action, reason, created_at)
            VALUES (:admin_id, :user_id, 'reinstate', :reason, NOW())
        ")->execute([
            ':admin_id' => $admin['id'],
            ':user_id' => $userId,
            ':reason' => 'Account reinstated by admin'
        ]);

        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'reinstatement', :content, CURRENT_TIMESTAMP)
        ")->execute([':uid' => $userId, ':content' => 'Your account has been reinstated']);

        $pdo->commit();

        // Send real-time notification
        sendAdminNotification('reinstate', $userId, $admin['id'], [
            'user_name' => $user['display_name']
        ]);

        header('Content-Type: application/json');
        echo json_encode(['success' => true, 'message' => 'User reinstated successfully']);
    } catch (PDOException $e) {
        $pdo->rollBack();
        error_log("Reinstate user error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to reinstate user']);
    }
}

/**
 * Get admin action logs
 */
function getAdminActionLogs($page = 1, $limit = 50) {
    global $pdo;
    requireAdmin();

    $offset = ($page - 1) * $limit;
    $limit = (int)$limit;
    $offset = (int)$offset;

    $stmt = $pdo->prepare("
        SELECT 
            aaa.id, aaa.admin_id, aaa.user_id, aaa.action, aaa.reason, aaa.created_at,
            admin.display_name AS admin_name,
            user.display_name AS user_name, user.email AS user_email
        FROM admin_user_actions aaa
        LEFT JOIN users admin ON aaa.admin_id = admin.id
        LEFT JOIN users user ON aaa.user_id = user.id
        ORDER BY aaa.created_at DESC
        LIMIT :limit OFFSET :offset
    ");
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();
    $logs = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($logs);
}

/**
 * Delete user with enhanced security checks
 */
function deleteUser($userId) {
    global $pdo;
    $admin = requireAdmin();

    $userId = (int)$userId;

    try {
        // Get target user
        $stmt = $pdo->prepare("SELECT id, role, display_name FROM users WHERE id = :id");
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user) {
            http_response_code(404);
            echo json_encode(['error' => 'User not found']);
            return;
        }

        // Check if admin can manage this user
        if (!canManageUser($admin, $user)) {
            http_response_code(403);
            echo json_encode(['error' => 'Cannot manage this user']);
            return;
        }

        // Cannot delete superadmin
        if ($user['role'] === 'superadmin') {
            http_response_code(403);
            echo json_encode(['error' => 'Cannot delete super admin']);
            return;
        }

        $pdo->beginTransaction();

        // Log the action
        $pdo->prepare("
            INSERT INTO admin_user_actions (admin_id, user_id, action, reason, created_at)
            VALUES (:admin_id, :user_id, 'delete', :reason, NOW())
        ")->execute([
            ':admin_id' => $admin['id'],
            ':user_id' => $userId,
            ':reason' => 'User deleted by admin'
        ]);

        // Delete user and all related data (cascade should handle most of it)
        $pdo->prepare("DELETE FROM users WHERE id = :id")->execute([':id' => $userId]);

        $pdo->commit();

        header('Content-Type: application/json');
        echo json_encode(['success' => true, 'message' => 'User deleted successfully']);
    } catch (PDOException $e) {
        $pdo->rollBack();
        error_log("Delete user error: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to delete user']);
    }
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
            VALUES (:uid, 'moderation', :content, CURRENT_TIMESTAMP)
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
            VALUES (:uid, 'announcement', :content, CURRENT_TIMESTAMP)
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

/**
 * Get all comments for moderation
 */
function getAllComments($page = 1, $limit = 50, $status = 'all') {
    global $pdo;
    requireAdmin();
    
    $offset = ($page - 1) * $limit;
    
    // Get comments with user and post information (removed status column as it doesn't exist)
    $stmt = $pdo->prepare("
        SELECT 
            c.id, 
            c.content, 
            c.created_at,
            u.display_name as user_name,
            u.email as user_email,
            p.title as post_title,
            p.id as post_id
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        LEFT JOIN posts p ON c.post_id = p.id
        ORDER BY c.created_at DESC
        LIMIT :limit OFFSET :offset
    ");
    
    $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();
    
    $comments = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Get total count for pagination
    $countStmt = $pdo->prepare("SELECT COUNT(*) as total FROM comments c");
    $countStmt->execute();
    $total = $countStmt->fetch(PDO::FETCH_ASSOC)['total'];
    
    // Debug: Log the results
    error_log("Comments query result: " . json_encode($comments));
    error_log("Total comments: " . $total);
    
    header('Content-Type: application/json');
    echo json_encode([
        'comments' => $comments,
        'pagination' => [
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'pages' => ceil($total / $limit)
        ]
    ]);
}

/**
 * Moderate a comment (delete only)
 */
function moderateComment($commentId, $data) {
    global $pdo;
    
    error_log("Moderate comment function called with ID: $commentId");
    error_log("Request data: " . json_encode($data));
    
    try {
        $admin = requireAdmin();
        error_log("Admin authenticated: " . $admin['id']);
        
        $commentId = (int)$commentId;
        $action = $data['action'] ?? '';
        
        error_log("Moderate comment request: ID=$commentId, action=$action");
        
        if ($action !== 'delete') {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid action. Only delete is supported for comments.']);
            return;
        }
        
        // Simple test - just try to delete without logging first
        $stmt = $pdo->prepare("DELETE FROM comments WHERE id = :id");
        $result = $stmt->execute([':id' => $commentId]);
        
        error_log("Comment deletion result: " . ($result ? 'success' : 'failed'));
        
        if ($stmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['error' => 'Comment not found']);
            return;
        }
        
        header('Content-Type: application/json');
        echo json_encode([
            'success' => true,
            'message' => 'Comment deleted successfully'
        ]);
        
    } catch (Exception $e) {
        error_log("Comment moderation error: " . $e->getMessage());
        error_log("Error trace: " . $e->getTraceAsString());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to delete comment: ' . $e->getMessage()]);
    }
}
