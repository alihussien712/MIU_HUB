<?php
// Reposts system - LinkedIn-style reposting
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';
use MiuHub\ProductionJWT;

/**
 * Send real-time repost notification to WebSocket server
 */
function sendRepostNotification($repostData) {
    realtime_post('/repost-notify', ['repost' => $repostData]);
}

/**
 * Create a repost of an existing post
 * POST /api/posts/{id}/repost
 * 
 * LinkedIn behavior: Creates a new post entry with repost metadata
 */
function createRepost($originalPostId) {
    global $pdo;
    
    $user = auth_require_user();
    if (!$user) {
        return;
    }
    
    $originalPostId = (int)$originalPostId;
    
    try {
        $pdo->beginTransaction();
        
        // Verify original post exists and get its data
        $postStmt = $pdo->prepare("
            SELECT id, author_id, title, description, category, location, images 
            FROM posts 
            WHERE id = :id LIMIT 1
        ");
        $postStmt->execute([':id' => $originalPostId]);
        $originalPost = $postStmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$originalPost) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(['error' => 'Original post not found']);
            return;
        }
        
        // Check if user already reposted this post (prevent duplicates)
        $checkStmt = $pdo->prepare("
            SELECT id FROM reposts 
            WHERE original_post_id = :original_id AND reposted_by_user_id = :user_id 
            LIMIT 1
        ");
        $checkStmt->execute([':original_id' => $originalPostId, ':user_id' => $user['id']]);
        
        if ($checkStmt->fetch(PDO::FETCH_ASSOC)) {
            $pdo->rollBack();
            http_response_code(409);
            echo json_encode(['error' => 'You have already reposted this post']);
            return;
        }
        
        // Create repost record only (LinkedIn-style - no new post created)
        $repostStmt = $pdo->prepare("
            INSERT INTO reposts (
                original_post_id, reposted_by_user_id, created_at
            ) VALUES (
                :original_id, :user_id, CURRENT_TIMESTAMP
            )
        ");
        
        $repostStmt->execute([
            ':original_id' => $originalPostId,
            ':user_id' => $user['id']
        ]);
        
        $repostId = $pdo->lastInsertId();
        
        // Create notification for original post author (if not same user) - LinkedIn-style
        if ($originalPost['author_id'] != $user['id']) {
            try {
                $notifyStmt = $pdo->prepare("
                    INSERT INTO notifications (user_id, type, content, link, created_at)
                    VALUES (:uid, 'repost', :content, :link, CURRENT_TIMESTAMP)
                ");
                $notifyStmt->execute([
                    ':uid' => $originalPost['author_id'],
                    ':content' => $user['display_name'] . ' reposted your post',
                    ':link' => '/post/' . $originalPostId
                ]);
            } catch (PDOException $e) {
                // Log notification error but don't fail the repost operation
                error_log('Notification creation failed: ' . $e->getMessage());
            }
        }
        
        $pdo->commit();
        
        // Send real-time repost notification
        sendRepostNotification([
            'original_post_id' => $originalPostId,
            'reposted_by_user_id' => $user['id'],
            'reposted_by_name' => $user['display_name'],
            'action' => 'created',
            'created_at' => time()
        ]);
        
        http_response_code(201);
        echo json_encode([
            'success' => true,
            'repost_id' => $repostId,
            'original_post_id' => $originalPostId,
            'message' => 'Post reposted successfully',
            'repost_post_id' => $repostId
        ]);
        
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('createRepost error: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to create repost']);
    }
}

/**
 * Delete a repost
 * DELETE /api/posts/{id}/repost
 * 
 * LinkedIn behavior: Removes repost from feed, deletes repost post entry
 */
function deleteRepost($originalPostId) {
    global $pdo;
    
    $user = auth_require_user();
    if (!$user) {
        return;
    }
    
    $originalPostId = (int)$originalPostId;
    
    try {
        $pdo->beginTransaction();
        
        // Find and delete the repost record (LinkedIn-style - no post deletion)
        $deleteRepostStmt = $pdo->prepare("
            DELETE FROM reposts 
            WHERE original_post_id = :original_id AND reposted_by_user_id = :user_id 
            LIMIT 1
        ");
        $deleteRepostStmt->execute([':original_id' => $originalPostId, ':user_id' => $user['id']]);
        
        if ($deleteRepostStmt->rowCount() === 0) {
            $pdo->rollBack();
            http_response_code(404);
            echo json_encode(['error' => 'Repost not found']);
            return;
        }
        
        $pdo->commit();
        
        // Send real-time repost notification
        sendRepostNotification([
            'original_post_id' => $originalPostId,
            'reposted_by_user_id' => $user['id'],
            'reposted_by_name' => $user['display_name'],
            'action' => 'deleted',
            'created_at' => time()
        ]);
        
        echo json_encode([
            'success' => true,
            'message' => 'Repost deleted successfully'
        ]);
        
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('deleteRepost error: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to delete repost']);
    }
}

/**
 * Check if current user has reposted a post
 * GET /api/posts/{id}/repost/status
 * 
 * LinkedIn behavior: Quick status check for UI state
 */
function checkRepostStatus($originalPostId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        echo json_encode(['reposted' => false]);
        return;
    }
    
    $originalPostId = (int)$originalPostId;
    
    // Optimized query with index
    $stmt = $pdo->prepare("
        SELECT id FROM reposts 
        WHERE original_post_id = :original_id AND reposted_by_user_id = :user_id 
        LIMIT 1
    ");
    $stmt->execute([':original_id' => $originalPostId, ':user_id' => $user['id']]);
    $reposted = $stmt->fetch(PDO::FETCH_ASSOC) !== false;
    
    echo json_encode(['reposted' => $reposted]);
}

/**
 * Get repost count for a post
 * GET /api/posts/{id}/repost/count
 * 
 * LinkedIn behavior: Shows total repost count
 */
function getRepostCount($originalPostId) {
    global $pdo;
    
    $originalPostId = (int)$originalPostId;
    
    // Optimized count query with index
    $stmt = $pdo->prepare("
        SELECT COUNT(*) AS count FROM reposts 
        WHERE original_post_id = :original_id
    ");
    $stmt->execute([':original_id' => $originalPostId]);
    $count = (int)$stmt->fetchColumn();
    
    echo json_encode(['count' => $count]);
}

/**
 * Get repost info for a post (who reposted it)
 * GET /api/posts/{id}/repost/info
 * 
 * LinkedIn behavior: Shows who reposted for banner display
 */
function getRepostInfo($originalPostId) {
    global $pdo;
    
    $originalPostId = (int)$originalPostId;
    
    // Get the latest repost for this original post (LinkedIn-style)
    $stmt = $pdo->prepare("
        SELECT r.original_post_id, u.display_name, u.id as reposted_by_id, r.created_at
        FROM reposts r
        LEFT JOIN users u ON r.reposted_by_user_id = u.id
        WHERE r.original_post_id = :original_id
        ORDER BY r.created_at DESC
        LIMIT 1
    ");
    $stmt->execute([':original_id' => $originalPostId]);
    $repostInfo = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($repostInfo) {
        echo json_encode([
            'is_repost' => true,
            'reposted_by_name' => $repostInfo['display_name'],
            'reposted_by_id' => $repostInfo['reposted_by_id'],
            'original_post_id' => $repostInfo['original_post_id'],
            'created_at' => $repostInfo['created_at']
        ]);
    } else {
        echo json_encode(['is_repost' => false]);
    }
}

/**
 * Get all reposts by a user (for profile page)
 * GET /api/users/{userId}/reposts
 * 
 * LinkedIn behavior: Shows user's reposts on their profile with original post content and repost metadata
 */
function getUserReposts($userId) {
    global $pdo;
    
    $userId = (int)$userId;
    $limit = isset($_GET['limit']) ? min((int)$_GET['limit'], 50) : 20;
    $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
    
    try {
        // LinkedIn-style query: Get original posts that user has reposted, with repost metadata
        $stmt = $pdo->prepare("
            SELECT 
                p.*,
                r.created_at as repost_created_at,
                u.display_name as reposted_by_name,
                u.id as reposted_by_id,
                au.display_name as author_display_name,
                au.avatar as author_avatar_raw,
                au.account_status as author_account_status
            FROM posts p
            INNER JOIN reposts r ON p.id = r.original_post_id
            LEFT JOIN users u ON r.reposted_by_user_id = u.id
            LEFT JOIN users au ON p.author_id = au.id
            WHERE r.reposted_by_user_id = :user_id
            ORDER BY r.created_at DESC
            LIMIT :limit OFFSET :offset
        ");
        
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        
        $reposts = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Process images and add repost metadata
        foreach ($reposts as &$repost) {
            $repost['images'] = $repost['images'] ? json_decode($repost['images'], true) : [];
            $repost['is_repost'] = true;
            // Same author fields the home feed returns (the posts table only stores author_name)
            $repost['author_name'] = $repost['author_display_name'] ?: ($repost['author_name'] ?: 'Unknown User');
            $repost['author_avatar'] = (($repost['author_account_status'] ?? 'active') === 'suspended') ? null : $repost['author_avatar_raw'];
            unset($repost['author_display_name'], $repost['author_avatar_raw'], $repost['author_account_status']);
            $repost['reposted_by_name'] = $repost['reposted_by_name'];
            $repost['reposted_by_id'] = $repost['reposted_by_id'];
            $repost['repost_created_at'] = $repost['repost_created_at'];
        }
        
        // Get total count for pagination
        $countStmt = $pdo->prepare("
            SELECT COUNT(*) as total 
            FROM reposts 
            WHERE reposted_by_user_id = :user_id
        ");
        $countStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $countStmt->execute();
        $total = (int)$countStmt->fetchColumn();
        
        echo json_encode([
            'success' => true,
            'reposts' => $reposts,
            'total' => $total
        ]);
        
    } catch (PDOException $e) {
        error_log('getUserReposts error: ' . $e->getMessage());
        http_response_code(500);
        echo json_encode(['error' => 'Failed to fetch user reposts']);
    }
}

/**
 * Get users who reposted a post (for detailed view)
 * GET /api/posts/{id}/repost/users
 * 
 * LinkedIn behavior: Shows who reposted a post
 */
function getRepostUsers($originalPostId) {
    global $pdo;
    
    $originalPostId = (int)$originalPostId;
    $limit = isset($_GET['limit']) ? min((int)$_GET['limit'], 50) : 10;
    $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
    
    try {
        $stmt = $pdo->prepare("
            SELECT u.id, u.display_name, r.created_at
            FROM reposts r
            INNER JOIN users u ON r.reposted_by_user_id = u.id
            WHERE r.original_post_id = :original_id
            ORDER BY r.created_at DESC
            LIMIT :limit OFFSET :offset
        ");
        
        $stmt->bindValue(':original_id', $originalPostId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        
        $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        echo json_encode([
            'success' => true,
            'users' => $users,
            'total' => count($users)
        ]);
        
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to fetch repost users']);
    }
}
?>