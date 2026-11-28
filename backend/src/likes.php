<?php
// Likes system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';
use MiuHub\ProductionJWT;
/**
 * Toggle like on a post
 */
function toggleLike($postId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    // ✅ Check if already liked
    $stmt = $pdo->prepare("SELECT id FROM likes WHERE post_id = :post_id AND user_id = :user_id");
    $stmt->execute([':post_id' => $postId, ':user_id' => $user['id']]);
    $existing = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($existing) {
        // ✅ Unlike
        $pdo->prepare("DELETE FROM likes WHERE id = :id")->execute([':id' => $existing['id']]);
        
        // ✅ Decrement safely (cannot go below zero)
        $pdo->prepare("
            UPDATE posts 
            SET likes_count = CASE WHEN likes_count > 0 THEN likes_count - 1 ELSE 0 END 
            WHERE id = :id
        ")->execute([':id' => $postId]);
        
        echo json_encode(['success' => true, 'liked' => false]);
    } else {
        // ✅ Like
        $pdo->prepare("
            INSERT INTO likes (post_id, user_id, created_at)
            VALUES (:post_id, :user_id, CURRENT_TIMESTAMP)
        ")->execute([
            ':post_id' => $postId,
            ':user_id' => $user['id']
        ]);
        
        $pdo->prepare("UPDATE posts SET likes_count = likes_count + 1 WHERE id = :id")
            ->execute([':id' => $postId]);
        
        // ✅ Create notification for post author (if not same user)
        $postStmt = $pdo->prepare("SELECT author_id FROM posts WHERE id = :id");
        $postStmt->execute([':id' => $postId]);
        $post = $postStmt->fetch(PDO::FETCH_ASSOC);
        
        if ($post && $post['author_id'] != $user['id']) {
            try {
                $pdo->prepare("
                    INSERT INTO notifications (user_id, type, content, link, created_at)
                    VALUES (:uid, 'like', :content, :link, CURRENT_TIMESTAMP)
                ")->execute([
                    ':uid' => $post['author_id'],
                    ':content' => $user['display_name'] . ' liked your post',
                    ':link' => '/post/' . $postId
                ]);
            } catch (PDOException $e) {
                // Log notification error but don't fail the like operation
                error_log('Notification creation failed: ' . $e->getMessage());
            }
        }
        
        echo json_encode(['success' => true, 'liked' => true]);
    }
}

/**
 * Get likes for a post
 */
function getLikes($postId) {
    global $pdo;
    
    $stmt = $pdo->prepare("
        SELECT l.*, u.display_name, u.avatar
        FROM likes l
        LEFT JOIN users u ON l.user_id = u.id
        WHERE l.post_id = :post_id
        ORDER BY l.created_at DESC
    ");
    $stmt->execute([':post_id' => $postId]);
    $likes = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    header('Content-Type: application/json');
    echo json_encode($likes);
}

/**
 * Check if current user liked a post
 */
function checkLikeStatus($postId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        echo json_encode(['liked' => false]);
        return;
    }
    
    $stmt = $pdo->prepare("SELECT id FROM likes WHERE post_id = :post_id AND user_id = :user_id");
    $stmt->execute([':post_id' => $postId, ':user_id' => $user['id']]);
    $liked = $stmt->fetch(PDO::FETCH_ASSOC) !== false;
    
    echo json_encode(['liked' => $liked]);
}

/**
 * Helper: decode JSON body safely
 */
function getLikeRequestPayload(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

/**
 * Helper: recalculate like count from DB and update posts table for consistency
 */
function refreshPostLikeCount(int $postId): int {
    global $pdo;
    $stmt = $pdo->prepare("SELECT COUNT(*) AS count FROM likes WHERE post_id = :post_id");
    $stmt->execute([':post_id' => $postId]);
    $count = (int)$stmt->fetchColumn();
    $update = $pdo->prepare("UPDATE posts SET likes_count = :count WHERE id = :id");
    $update->execute([':count' => $count, ':id' => $postId]);
    return $count;
}

/**
 * POST /api/likes/toggle
 */
function toggleLikeRealtime() {
    global $pdo;
    $user = getUserFromJwt();

    if (!$user) {
        json_response(['error' => 'Unauthorized'], 401);
    }

    $payload = getLikeRequestPayload();
    $postId = isset($payload['post_id']) ? (int)$payload['post_id'] : 0;

    if ($postId <= 0) {
        json_response(['error' => 'post_id is required'], 422);
    }

    try {
        $pdo->beginTransaction();

        $postStmt = $pdo->prepare("SELECT id, author_id FROM posts WHERE id = :id LIMIT 1");
        $postStmt->execute([':id' => $postId]);
        $post = $postStmt->fetch(PDO::FETCH_ASSOC);

        if (!$post) {
            $pdo->rollBack();
            json_response(['error' => 'Post not found'], 404);
        }

        $likeStmt = $pdo->prepare("SELECT id FROM likes WHERE post_id = :post_id AND user_id = :user_id LIMIT 1");
        $likeStmt->execute([':post_id' => $postId, ':user_id' => $user['id']]);
        $existing = $likeStmt->fetch(PDO::FETCH_ASSOC);

        if ($existing) {
            $deleteStmt = $pdo->prepare("DELETE FROM likes WHERE id = :id");
            $deleteStmt->execute([':id' => $existing['id']]);
        } else {
            $insert = $pdo->prepare("
                INSERT INTO likes (post_id, user_id, created_at)
                VALUES (:post_id, :user_id, CURRENT_TIMESTAMP)
            ");
            try {
                $insert->execute([
                    ':post_id' => $postId,
                    ':user_id' => $user['id']
                ]);
            } catch (PDOException $e) {
                // Handle foreign key constraint violations
                if (strpos($e->getMessage(), 'foreign key constraint fails') !== false) {
                    $pdo->rollBack();
                    if (strpos($e->getMessage(), 'fk_like_user') !== false) {
                        json_response(['error' => 'User account not found'], 404);
                    } elseif (strpos($e->getMessage(), 'fk_like_post') !== false) {
                        json_response(['error' => 'Post not found'], 404);
                    } else {
                        json_response(['error' => 'Invalid post or user'], 400);
                    }
                }
                throw $e; // Re-throw other errors
            }

            if ($post['author_id'] != $user['id']) {
                try {
                    $notify = $pdo->prepare("
                        INSERT INTO notifications (user_id, type, content, link, created_at)
                        VALUES (:uid, 'like', :content, :link, CURRENT_TIMESTAMP)
                    ");
                    $notify->execute([
                        ':uid' => $post['author_id'],
                        ':content' => $user['display_name'] . ' liked your post',
                        ':link' => '/post/' . $postId
                    ]);
                } catch (PDOException $e) {
                    // Log notification error but don't fail the like operation
                    error_log('Notification creation failed: ' . $e->getMessage());
                }
            }
        }

        $count = refreshPostLikeCount($postId);
        $pdo->commit();

        json_response([
            'liked' => !$existing,
            'count' => $count
        ]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('toggleLikeRealtime error: ' . $e->getMessage());
        json_response(['error' => 'Failed to toggle like'], 500);
    }
}

/**
 * GET /api/likes/status?post_id=ID
 */
function getRealtimeLikeStatus() {
    global $pdo;
    $postId = isset($_GET['post_id']) ? (int)$_GET['post_id'] : 0;

    if ($postId <= 0) {
        json_response(['error' => 'post_id is required'], 422);
    }

    $user = getUserFromJwt();
    if (!$user) {
        json_response(['liked' => false]);
    }

    $stmt = $pdo->prepare("SELECT 1 FROM likes WHERE post_id = :post_id AND user_id = :user_id LIMIT 1");
    $stmt->execute([':post_id' => $postId, ':user_id' => $user['id']]);
    json_response(['liked' => (bool)$stmt->fetchColumn()]);
}

/**
 * GET /api/likes/count?post_id=ID
 */
function getRealtimeLikeCount() {
    global $pdo;
    $postId = isset($_GET['post_id']) ? (int)$_GET['post_id'] : 0;

    if ($postId <= 0) {
        json_response(['error' => 'post_id is required'], 422);
    }

    $stmt = $pdo->prepare("SELECT COUNT(*) AS count FROM likes WHERE post_id = :post_id");
    $stmt->execute([':post_id' => $postId]);
    json_response(['count' => (int)$stmt->fetchColumn()]);
}
