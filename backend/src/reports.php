<?php
// Reports system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

function suspendUserFromReportReview($adminUser, $targetUserId, $encodedReason) {
    global $pdo;

    $adminId = (int)($adminUser['id'] ?? 0);
    $targetUserId = (int)$targetUserId;
    $encodedReason = trim((string)$encodedReason);

    if ($adminId <= 0 || $targetUserId <= 0) {
        throw new Exception('Invalid admin or user id');
    }

    if ($encodedReason === '') {
        throw new Exception('Suspension reason is required');
    }

    if (strlen($encodedReason) > 255) {
        throw new Exception('Reason must be 255 characters or less');
    }

    $stmt = $pdo->prepare("SELECT id, account_status, role, display_name FROM users WHERE id = :id");
    $stmt->execute([':id' => $targetUserId]);
    $targetUser = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$targetUser) {
        throw new Exception('User not found');
    }

    if (!canManageUser($adminUser, $targetUser)) {
        throw new Exception('Cannot manage this user');
    }

    if (($targetUser['account_status'] ?? 'active') === 'suspended') {
        throw new Exception('User is already suspended');
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare("
            UPDATE users 
            SET account_status = 'suspended', suspended_at = NOW(), suspension_reason = :reason, is_online = 0
            WHERE id = :id
        ")->execute([':id' => $targetUserId, ':reason' => $encodedReason]);

        $pdo->prepare("UPDATE posts SET status = 'hidden' WHERE author_id = :id")
            ->execute([':id' => $targetUserId]);

        $pdo->prepare("
            INSERT INTO admin_user_actions (admin_id, user_id, action, reason, created_at)
            VALUES (:admin_id, :user_id, 'suspend', :reason, NOW())
        ")->execute([
            ':admin_id' => $adminId,
            ':user_id' => $targetUserId,
            ':reason' => $encodedReason
        ]);

        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, created_at)
            VALUES (:uid, 'suspension', :content, CURRENT_TIMESTAMP)
        ")->execute([
            ':uid' => $targetUserId,
            ':content' => "Your account has been suspended. Reason: {$encodedReason}"
        ]);

        $pdo->commit();
    } catch (Exception $e) {
        $pdo->rollBack();
        throw $e;
    }
}

/**
 * Create report
 */
function createReport($data) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (($user['account_status'] ?? 'active') === 'suspended') {
        http_response_code(403);
        echo json_encode(['error' => 'Account suspended']);
        return;
    }

    $postId = isset($data['post_id']) ? (int)$data['post_id'] : 0;
    $reason = trim((string)($data['reason'] ?? ''));

    if ($postId <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid post_id']);
        return;
    }

    if ($reason === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Reason is required']);
        return;
    }

    if (mb_strlen($reason) > 500) {
        http_response_code(400);
        echo json_encode(['error' => 'Reason must be 500 characters or less']);
        return;
    }

    // Ensure post exists and cannot be reported by its owner
    $stmt = $pdo->prepare("SELECT id, author_id FROM posts WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $postId]);
    $postRow = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$postRow) {
        http_response_code(404);
        echo json_encode(['error' => 'Post not found']);
        return;
    }

    if ((int)$postRow['author_id'] === (int)$user['id']) {
        http_response_code(403);
        echo json_encode(['error' => 'You cannot report your own post']);
        return;
    }

    // Prevent duplicate report from same user
    $stmt = $pdo->prepare("
        SELECT id FROM reports 
        WHERE post_id = :post_id AND reporter_id = :reporter_id
        LIMIT 1
    ");
    $stmt->execute([':post_id' => $postId, ':reporter_id' => $user['id']]);
    if ($stmt->fetch()) {
        http_response_code(400);
        echo json_encode(['error' => 'You have already reported this post']);
        return;
    }

    // Insert report (MySQL TIMESTAMP handles created_at automatically)
    $stmt = $pdo->prepare("
        INSERT INTO reports (post_id, reporter_id, reason, status, created_at)
        VALUES (:post_id, :reporter_id, :reason, 'pending', UNIX_TIMESTAMP())
    ");
    $stmt->execute([
        ':post_id' => $postId,
        ':reporter_id' => $user['id'],
        ':reason' => $reason
    ]);

    $reportId = $pdo->lastInsertId();

    // Check if post has multiple reports (auto-hide threshold)
    $stmt = $pdo->prepare("SELECT COUNT(*) AS count FROM reports WHERE post_id = :post_id");
    $stmt->execute([':post_id' => $postId]);
    $count = (int)$stmt->fetch(PDO::FETCH_ASSOC)['count'];

    if ($count >= 5) {
        // Auto-hide post when threshold exceeded
        $pdo->prepare("UPDATE posts SET status = 'hidden' WHERE id = :id")
            ->execute([':id' => $postId]);
    }

    http_response_code(201);
    echo json_encode(['success' => true, 'id' => $reportId]);
}

/**
 * Get all reports (admin only)
 */
function getAllReports() {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user || !isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    $stmt = $pdo->query("
        SELECT r.*, 
               p.title AS post_title,
               u.display_name AS reporter_name,
               admin.display_name AS reviewer_name
        FROM reports r
        LEFT JOIN posts p ON r.post_id = p.id
        LEFT JOIN users u ON r.reporter_id = u.id
        LEFT JOIN users admin ON r.reviewed_by = admin.id
        ORDER BY r.created_at DESC
    ");
    $reports = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($reports);
}

/**
 * Update report status (admin only)
 */
function updateReportStatus($reportId, $data) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user || !isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return;
    }

    $status = $data['status'] ?? '';
    $action = $data['action'] ?? ''; // 'approve', 'reject', 'delete_post'
    $suspend = $data['suspend'] ?? null;

    if (!in_array($status, ['pending', 'approved', 'rejected'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid status']);
        return;
    }

    $reportId = (int)$reportId;

    // Get report + reported post author (needed for optional suspension)
    $stmt = $pdo->prepare("
        SELECT r.post_id, p.author_id
        FROM reports r
        LEFT JOIN posts p ON r.post_id = p.id
        WHERE r.id = :id
        LIMIT 1
    ");
    $stmt->execute([':id' => $reportId]);
    $report = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$report) {
        http_response_code(404);
        echo json_encode(['error' => 'Report not found']);
        return;
    }

    if (!$report['post_id']) {
        http_response_code(404);
        echo json_encode(['error' => 'Reported post not found']);
        return;
    }

    // Update report status + reviewer
    $pdo->prepare("
        UPDATE reports 
        SET status = :status, reviewed_by = :reviewer, reviewed_at = UNIX_TIMESTAMP()
        WHERE id = :id
    ")->execute([
        ':status' => $status,
        ':reviewer' => $user['id'],
        ':id' => $reportId
    ]);

    // Optional suspension of the reported post author (reuse existing suspension logic)
    if ($suspend) {
        $authorId = isset($report['author_id']) ? (int)$report['author_id'] : 0;
        if ($authorId <= 0) {
            http_response_code(400);
            echo json_encode(['error' => 'Cannot suspend: reported post has no author']);
            return;
        }

        $duration = is_array($suspend) ? ($suspend['duration'] ?? null) : null;
        $customSeconds = is_array($suspend) ? (int)($suspend['custom_seconds'] ?? 0) : 0;
        $customReason = is_array($suspend) ? trim((string)($suspend['reason'] ?? '')) : '';

        $allowedDurations = ['1d', '3d', '1w', '1m', 'custom'];
        if (!in_array($duration, $allowedDurations, true)) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid suspension duration']);
            return;
        }

        $seconds = 0;
        if ($duration === '1d') { $seconds = 86400; }
        elseif ($duration === '3d') { $seconds = 3 * 86400; }
        elseif ($duration === '1w') { $seconds = 7 * 86400; }
        elseif ($duration === '1m') { $seconds = 30 * 86400; }
        elseif ($duration === 'custom') {
            if ($customSeconds <= 0 || $customSeconds > 365 * 86400) {
                http_response_code(400);
                echo json_encode(['error' => 'custom_seconds must be between 1 and 31536000']);
                return;
            }
            $seconds = $customSeconds;
        }

        $until = time() + $seconds;
        $encodedReason = 'TEMP_SUSPEND_UNTIL:' . $until . '|' . ($customReason !== '' ? $customReason : 'Suspended due to report review');

        // Reuse the same suspension behavior (user status, hide posts, admin action log, notification)
        try {
            suspendUserFromReportReview($user, $authorId, $encodedReason);
        } catch (Exception $e) {
            http_response_code(400);
            echo json_encode(['error' => $e->getMessage()]);
            return;
        }
    }

    // Take corresponding action on the post
    if ($action === 'delete_post') {
        $pdo->prepare("DELETE FROM posts WHERE id = :id")->execute([':id' => $report['post_id']]);
    } elseif ($action === 'approve') {
        $pdo->prepare("UPDATE posts SET status = 'hidden' WHERE id = :id")->execute([':id' => $report['post_id']]);
    } elseif ($action === 'reject') {
        $pdo->prepare("UPDATE posts SET status = 'open' WHERE id = :id")->execute([':id' => $report['post_id']]);
    }

    echo json_encode(['success' => true]);
}

/**
 * Get post details for admin review
 */
function getPostDetailsForAdmin($postId) {
    global $pdo;
    
    try {
        $stmt = $pdo->prepare("
            SELECT p.*, 
                   u.display_name as author_name, 
                   u.email as author_email,
                   u.avatar as author_avatar,
                   u.account_status as author_status
            FROM posts p
            LEFT JOIN users u ON p.author_id = u.id
            WHERE p.id = :post_id
            LIMIT 1
        ");
        $stmt->execute([':post_id' => $postId]);
        $post = $stmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$post) {
            return ['success' => false, 'error' => 'Post not found'];
        }
        
        // Parse images if they exist
        if ($post['images']) {
            $post['images'] = json_decode($post['images'], true) ?: [];
        } else {
            $post['images'] = [];
        }
        
        // Get report count for this post
        $reportStmt = $pdo->prepare("
            SELECT COUNT(*) as report_count,
                   GROUP_CONCAT(DISTINCT reason SEPARATOR ', ') as reasons
            FROM reports 
            WHERE post_id = :post_id
        ");
        $reportStmt->execute([':post_id' => $postId]);
        $reportData = $reportStmt->fetch(PDO::FETCH_ASSOC);
        
        $post['report_count'] = (int)$reportData['report_count'];
        $post['report_reasons'] = $reportData['reasons'] ?: 'None';
        
        return [
            'success' => true,
            'post' => $post
        ];
        
    } catch (PDOException $e) {
        error_log("Error getting post details: " . $e->getMessage());
        return ['success' => false, 'error' => 'Database error occurred'];
    }
}
