<?php
// Lost & Found Claims system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

/**
 * Create a claim (found/lost) on a Lost & Found post
 */
function createLostFoundClaim($data) {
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
    $claimType = isset($data['claim_type']) ? $data['claim_type'] : '';

    if ($postId <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid post_id']);
        return;
    }

    if (!in_array($claimType, ['found', 'lost'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid claim_type. Must be "found" or "lost"']);
        return;
    }

    // Ensure post exists and is a lost_found post
    $stmt = $pdo->prepare("SELECT id, author_id, category, lost_found_type FROM posts WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $postId]);
    $post = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$post) {
        http_response_code(404);
        echo json_encode(['error' => 'Post not found']);
        return;
    }

    if ($post['category'] !== 'lost_found') {
        http_response_code(400);
        echo json_encode(['error' => 'This is not a Lost & Found post']);
        return;
    }

    // Validate claim type matches post type
    if ($post['lost_found_type'] === 'lost' && $claimType !== 'found') {
        http_response_code(400);
        echo json_encode(['error' => 'This is a lost item. You can only claim it as "found"']);
        return;
    }

    if ($post['lost_found_type'] === 'found' && $claimType !== 'lost') {
        http_response_code(400);
        echo json_encode(['error' => 'This is a found item. You can only claim it as "lost"']);
        return;
    }

    // Prevent post author from claiming their own post
    if ((int)$post['author_id'] === (int)$user['id']) {
        http_response_code(403);
        echo json_encode(['error' => 'You cannot claim your own post']);
        return;
    }

    // Prevent multiple claims - only one user can claim a post
    $stmt = $pdo->prepare("
        SELECT id, user_id, claim_type FROM lost_found_claims 
        WHERE post_id = :post_id
        LIMIT 1
    ");
    $stmt->execute([':post_id' => $postId]);
    $existingClaim = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($existingClaim) {
        if ((int)$existingClaim['user_id'] === (int)$user['id']) {
            http_response_code(400);
            echo json_encode(['error' => 'You have already claimed this item']);
            return;
        } else {
            http_response_code(400);
            echo json_encode(['error' => 'This item has already been claimed by another user']);
            return;
        }
    }

    // Insert claim
    $stmt = $pdo->prepare("
        INSERT INTO lost_found_claims (post_id, user_id, claim_type, created_at)
        VALUES (:post_id, :user_id, :claim_type, UNIX_TIMESTAMP())
    ");
    $stmt->execute([
        ':post_id' => $postId,
        ':user_id' => $user['id'],
        ':claim_type' => $claimType
    ]);

    $claimId = $pdo->lastInsertId();

    // Update post status if needed (optional: mark as resolved when claimed)
    $claimCountStmt = $pdo->prepare("SELECT COUNT(*) as count FROM lost_found_claims WHERE post_id = :post_id");
    $claimCountStmt->execute([':post_id' => $postId]);
    $claimCount = (int)$claimCountStmt->fetch(PDO::FETCH_ASSOC)['count'];

    // Auto-resolve post if it has multiple claims (optional logic)
    if ($claimCount >= 3) {
        $pdo->prepare("UPDATE posts SET status = 'resolved' WHERE id = :id")
            ->execute([':id' => $postId]);
    }

    http_response_code(201);
    echo json_encode([
        'success' => true, 
        'id' => $claimId,
        'claim_type' => $claimType,
        'claim_count' => $claimCount
    ]);
}

/**
 * Get claims for a specific post
 */
function getLostFoundClaims($postId) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $postId = (int)$postId;
    if ($postId <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid post_id']);
        return;
    }

    // Get claims with user details
    $stmt = $pdo->prepare("
        SELECT 
            lfc.id,
            lfc.claim_type,
            lfc.created_at,
            u.display_name,
            u.email,
            u.avatar
        FROM lost_found_claims lfc
        LEFT JOIN users u ON lfc.user_id = u.id
        WHERE lfc.post_id = :post_id
        ORDER BY lfc.created_at DESC
    ");
    $stmt->execute([':post_id' => $postId]);
    $claims = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Group by claim type
    $groupedClaims = [
        'found' => [],
        'lost' => []
    ];

    foreach ($claims as $claim) {
        $groupedClaims[$claim['claim_type']][] = [
            'id' => $claim['id'],
            'user_name' => $claim['display_name'],
            'user_email' => $claim['email'],
            'user_avatar' => $claim['avatar'],
            'created_at' => $claim['created_at']
        ];
    }

    header('Content-Type: application/json');
    echo json_encode([
        'post_id' => $postId,
        'claims' => $groupedClaims,
        'total_found_claims' => count($groupedClaims['found']),
        'total_lost_claims' => count($groupedClaims['lost']),
        'total_claims' => count($claims)
    ]);
}

/**
 * Delete a claim
 */
function deleteLostFoundClaim($postId, $claimType) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $postId = (int)$postId;
    if ($postId <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid post_id']);
        return;
    }

    if (!in_array($claimType, ['found', 'lost'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid claim_type']);
        return;
    }

    // Delete the claim
    $stmt = $pdo->prepare("
        DELETE FROM lost_found_claims 
        WHERE post_id = :post_id AND user_id = :user_id AND claim_type = :claim_type
    ");
    $stmt->execute([
        ':post_id' => $postId,
        ':user_id' => $user['id'],
        ':claim_type' => $claimType
    ]);

    if ($stmt->rowCount() === 0) {
        http_response_code(404);
        echo json_encode(['error' => 'Claim not found']);
        return;
    }

    // Update post status back to open if no more claims
    $claimCountStmt = $pdo->prepare("SELECT COUNT(*) as count FROM lost_found_claims WHERE post_id = :post_id");
    $claimCountStmt->execute([':post_id' => $postId]);
    $claimCount = (int)$claimCountStmt->fetch(PDO::FETCH_ASSOC)['count'];

    if ($claimCount === 0) {
        $pdo->prepare("UPDATE posts SET status = 'open' WHERE id = :id")
            ->execute([':id' => $postId]);
    }

    echo json_encode(['success' => true, 'remaining_claims' => $claimCount]);
}

/**
 * Get user's claim status for a post
 */
function getUserClaimStatus($postId) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $postId = (int)$postId;
    if ($postId <= 0) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid post_id']);
        return;
    }

    $stmt = $pdo->prepare("
        SELECT claim_type, created_at 
        FROM lost_found_claims 
        WHERE post_id = :post_id AND user_id = :user_id
    ");
    $stmt->execute([':post_id' => $postId, ':user_id' => $user['id']]);
    $claims = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $userClaims = [];
    foreach ($claims as $claim) {
        $userClaims[$claim['claim_type']] = [
            'claimed' => true,
            'created_at' => $claim['created_at']
        ];
    }

    header('Content-Type: application/json');
    echo json_encode([
        'post_id' => $postId,
        'user_claims' => $userClaims,
        'has_found_claim' => isset($userClaims['found']),
        'has_lost_claim' => isset($userClaims['lost'])
    ]);
}
?>
