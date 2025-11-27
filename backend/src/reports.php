<?php
// Reports system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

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

    $postId = $data['post_id'] ?? null;
    $reason = trim($data['reason'] ?? '');

    if (!$postId || !$reason) {
        http_response_code(400);
        echo json_encode(['error' => 'Post ID and reason required']);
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

    if (!in_array($status, ['pending', 'approved', 'rejected'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid status']);
        return;
    }

    // Get report details
    $stmt = $pdo->prepare("SELECT post_id FROM reports WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $reportId]);
    $report = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$report) {
        http_response_code(404);
        echo json_encode(['error' => 'Report not found']);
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
