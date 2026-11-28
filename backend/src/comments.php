<?php
// Comments system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';
use MiuHub\ProductionJWT;
/**
 * Get comments for a post
 */
function getComments($postId) {
    global $pdo;
    
    $stmt = $pdo->prepare("
        SELECT c.*, u.display_name, u.avatar, u.role
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.post_id = :post_id
        ORDER BY c.created_at ASC
    ");
    $stmt->execute([':post_id' => $postId]);
    $comments = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    header('Content-Type: application/json');
    echo json_encode($comments);
}

/**
 * Create comment
 */
function createComment($data) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $postId = $data['post_id'] ?? null;
    $content = trim($data['content'] ?? '');
    
    if (!$postId || !$content) {
        http_response_code(400);
        echo json_encode(['error' => 'Post ID and content required']);
        return;
    }
    
    // ✅ MySQL TIMESTAMP is auto-handled with DEFAULT CURRENT_TIMESTAMP
    $stmt = $pdo->prepare("
        INSERT INTO comments (post_id, user_id, content, created_at)
        VALUES (:post_id, :user_id, :content, CURRENT_TIMESTAMP)
    ");
    $stmt->execute([
        ':post_id' => $postId,
        ':user_id' => $user['id'],
        ':content' => $content
    ]);
    
    $commentId = $pdo->lastInsertId();
    
    // ✅ Update post comment count (safe even if column default 0)
    $pdo->prepare("UPDATE posts SET comments_count = comments_count + 1 WHERE id = :id")
        ->execute([':id' => $postId]);
    
    // ✅ Create notification for post author
    $postStmt = $pdo->prepare("SELECT author_id FROM posts WHERE id = :id");
    $postStmt->execute([':id' => $postId]);
    $post = $postStmt->fetch(PDO::FETCH_ASSOC);
    
    if ($post && $post['author_id'] != $user['id']) {
        $pdo->prepare("
            INSERT INTO notifications (user_id, type, content, link, created_at)
            VALUES (:uid, 'comment', :content, :link, CURRENT_TIMESTAMP)
        ")->execute([
            ':uid' => $post['author_id'],
            ':content' => $user['display_name'] . ' commented on your post',
            ':link' => '/post/' . $postId
        ]);
    }
    
    http_response_code(201);
    echo json_encode(['success' => true, 'id' => $commentId]);
}

/**
 * Delete comment
 */
function deleteComment($commentId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    // ✅ Check if user owns comment or is admin
    $stmt = $pdo->prepare("SELECT user_id, post_id FROM comments WHERE id = :id");
    $stmt->execute([':id' => $commentId]);
    $comment = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$comment) {
        http_response_code(404);
        echo json_encode(['error' => 'Comment not found']);
        return;
    }
    
    if ($comment['user_id'] != $user['id'] && !isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Forbidden']);
        return;
    }
    
    // ✅ Delete comment
    $pdo->prepare("DELETE FROM comments WHERE id = :id")->execute([':id' => $commentId]);
    
    // ✅ Safely reduce comments count (cannot go negative)
    $pdo->prepare("
        UPDATE posts
        SET comments_count = CASE WHEN comments_count > 0 THEN comments_count - 1 ELSE 0 END
        WHERE id = :id
    ")->execute([':id' => $comment['post_id']]);
    
    echo json_encode(['success' => true]);
}

/**
 * Helpers for real-time comment endpoints (additive only)
 */
function getCommentRequestPayload(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function fetchCommentWithAuthor(int $commentId): ?array {
    global $pdo;
    $stmt = $pdo->prepare("
        SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
               u.display_name AS author_name
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.id = :id
        LIMIT 1
    ");
    $stmt->execute([':id' => $commentId]);
    $comment = $stmt->fetch(PDO::FETCH_ASSOC);
    return $comment ?: null;
}

/**
 * POST /api/comments/add
 */
function addCommentRealtime() {
    global $pdo;
    $user = getUserFromJwt();

    if (!$user) {
        json_response(['error' => 'Unauthorized'], 401);
    }

    $payload = getCommentRequestPayload();
    $postId = isset($payload['post_id']) ? (int)$payload['post_id'] : 0;
    $content = trim($payload['content'] ?? '');

    if ($postId <= 0 || $content === '') {
        json_response(['error' => 'post_id and content are required'], 422);
    }

    try {
        $pdo->beginTransaction();

        $insert = $pdo->prepare("
            INSERT INTO comments (post_id, user_id, content, created_at)
            VALUES (:post_id, :user_id, :content, CURRENT_TIMESTAMP)
        ");
        $insert->execute([
            ':post_id' => $postId,
            ':user_id' => $user['id'],
            ':content' => $content
        ]);

        $commentId = (int)$pdo->lastInsertId();

        $pdo->prepare("UPDATE posts SET comments_count = comments_count + 1 WHERE id = :id")
            ->execute([':id' => $postId]);

        $postStmt = $pdo->prepare("SELECT author_id FROM posts WHERE id = :id LIMIT 1");
        $postStmt->execute([':id' => $postId]);
        $post = $postStmt->fetch(PDO::FETCH_ASSOC);

        if ($post && (int)$post['author_id'] !== (int)$user['id']) {
            try {
                $notify = $pdo->prepare("
                    INSERT INTO notifications (user_id, type, content, link, created_at)
                    VALUES (:uid, 'comment', :content, :link, CURRENT_TIMESTAMP)
                ");
                $notify->execute([
                    ':uid' => $post['author_id'],
                    ':content' => $user['display_name'] . ' commented on your post',
                    ':link' => '/post/' . $postId
                ]);
            } catch (PDOException $e) {
                // Log notification error but don't fail the comment operation
                error_log('Notification creation failed: ' . $e->getMessage());
            }
        }

        $comment = fetchCommentWithAuthor($commentId);
        $pdo->commit();

        json_response([
            'success' => true,
            'comment' => $comment
        ]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('addCommentRealtime error: ' . $e->getMessage());
        json_response(['error' => 'Failed to add comment'], 500);
    }
}

/**
 * GET /api/comments/list?post_id=ID
 */
function listCommentsRealtime() {
    global $pdo;
    $postId = isset($_GET['post_id']) ? (int)$_GET['post_id'] : 0;

    if ($postId <= 0) {
        json_response(['error' => 'post_id is required'], 422);
    }

    $stmt = $pdo->prepare("
        SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
               u.display_name AS author_name
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.post_id = :post_id
        ORDER BY c.created_at ASC
    ");
    $stmt->execute([':post_id' => $postId]);
    $comments = $stmt->fetchAll(PDO::FETCH_ASSOC);

    json_response($comments);
}

/**
 * GET /api/comments/count?post_id=ID
 */
function getRealtimeCommentCount() {
    global $pdo;
    $postId = isset($_GET['post_id']) ? (int)$_GET['post_id'] : 0;

    if ($postId <= 0) {
        json_response(['error' => 'post_id is required'], 422);
    }

    $stmt = $pdo->prepare("SELECT COUNT(*) AS count FROM comments WHERE post_id = :post_id");
    $stmt->execute([':post_id' => $postId]);
    $count = (int)$stmt->fetchColumn();

    json_response(['count' => $count]);
}
