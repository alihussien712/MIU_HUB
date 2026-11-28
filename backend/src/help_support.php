<?php
global $pdo;
require_once __DIR__ . '/db.php';

/**
 * Add support click to a help & support post
 * Multiple users can support each post (like Lost & Found claims)
 */
function addSupportClick($postId, $userId) {
    global $pdo;

    try {
        // Verify post exists and is in help & support category
        $postStmt = $pdo->prepare("
            SELECT id, category FROM posts
            WHERE id = :post_id AND category = 'help'
        ");
        $postStmt->execute([':post_id' => $postId]);
        $post = $postStmt->fetch(PDO::FETCH_ASSOC);

        if (!$post) {
            return ['success' => false, 'error' => 'Post not found or not in Help & Support category'];
        }

        // Check if user already supported this post
        $existingStmt = $pdo->prepare("
            SELECT id FROM help_support_clicks
            WHERE post_id = :post_id AND user_id = :user_id
        ");
        $existingStmt->execute([
            ':post_id' => $postId,
            ':user_id' => $userId
        ]);
        $existing = $existingStmt->fetch(PDO::FETCH_ASSOC);

        if ($existing) {
            return ['success' => false, 'error' => 'You have already supported this post'];
        }

        // Get user's display name for storage
        $userStmt = $pdo->prepare("
            SELECT display_name, email FROM users WHERE id = :user_id
        ");
        $userStmt->execute([':user_id' => $userId]);
        $user = $userStmt->fetch(PDO::FETCH_ASSOC);

        $userName = $user['display_name'] ?? substr($user['email'], 0, strpos($user['email'], '@')) ?? 'Anonymous User';

        // Add support click with user name
        $insertStmt = $pdo->prepare("
            INSERT INTO help_support_clicks (post_id, user_id, user_name, created_at)
            VALUES (:post_id, :user_id, :user_name, UNIX_TIMESTAMP())
        ");
        $insertStmt->execute([
            ':post_id' => $postId,
            ':user_id' => $userId,
            ':user_name' => $userName
        ]);

        return [
            'success' => true,
            'message' => 'Support added successfully',
            'user_name' => $userName
        ];

    } catch (PDOException $e) {
        error_log("Error adding support click: " . $e->getMessage());
        if ($e->getCode() == 23000) { // Duplicate entry error
            return ['success' => false, 'error' => 'You have already supported this post'];
        }
        return ['success' => false, 'error' => 'Database error occurred'];
    }
}

/**
 * Get support clicks for a post
 */
function getSupportClicks($postId) {
    global $pdo;
    
    try {
        $stmt = $pdo->prepare("
            SELECT hsc.user_id, hsc.user_name, u.display_name, hsc.created_at
            FROM help_support_clicks hsc
            LEFT JOIN users u ON hsc.user_id = u.id
            WHERE hsc.post_id = :post_id
            ORDER BY hsc.created_at DESC
        ");
        $stmt->execute([':post_id' => $postId]);
        $clicks = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Use stored user_name first, fallback to display_name, then to email prefix
        foreach ($clicks as &$click) {
            if (!empty($click['user_name'])) {
                $click['user_name'] = $click['user_name'];
            } elseif (!empty($click['display_name'])) {
                $click['user_name'] = $click['display_name'];
            } else {
                // Get email as fallback
                $emailStmt = $pdo->prepare("SELECT email FROM users WHERE id = :user_id LIMIT 1");
                $emailStmt->execute([':user_id' => $click['user_id']]);
                $email = $emailStmt->fetch(PDO::FETCH_ASSOC);
                $click['user_name'] = $email ? substr($email['email'], 0, strpos($email['email'], '@')) : 'Anonymous User';
            }
        }
        
        return [
            'success' => true,
            'clicks' => $clicks,
            'count' => count($clicks)
        ];
        
    } catch (PDOException $e) {
        error_log("Error getting support clicks: " . $e->getMessage());
        return ['success' => false, 'error' => 'Database error occurred'];
    }
}

/**
 * Check if current user has supported a post
 */
function checkUserSupportStatus($postId, $userId) {
    global $pdo;
    
    try {
        $stmt = $pdo->prepare("
            SELECT id FROM help_support_clicks 
            WHERE post_id = :post_id AND user_id = :user_id
            LIMIT 1
        ");
        $stmt->execute([
            ':post_id' => $postId,
            ':user_id' => $userId
        ]);
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        
        return [
            'success' => true,
            'has_supported' => !!$result
        ];
        
    } catch (PDOException $e) {
        error_log("Error checking support status: " . $e->getMessage());
        return ['success' => false, 'error' => 'Database error occurred'];
    }
}

/**
 * Remove support click
 */
function removeSupportClick($postId, $userId) {
    global $pdo;
    
    try {
        $stmt = $pdo->prepare("
            DELETE FROM help_support_clicks 
            WHERE post_id = :post_id AND user_id = :user_id
        ");
        $stmt->execute([
            ':post_id' => $postId,
            ':user_id' => $userId
        ]);
        
        return [
            'success' => true,
            'message' => 'Support removed successfully'
        ];
        
    } catch (PDOException $e) {
        error_log("Error removing support click: " . $e->getMessage());
        return ['success' => false, 'error' => 'Database error occurred'];
    }
}
?>
