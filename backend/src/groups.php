<?php
// Group chats system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';
use MiuHub\ProductionJWT;
/**
 * Create group
 */
function createGroup($data, $files = []) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $name = trim($data['name'] ?? '');
    $description = trim($data['description'] ?? '');
    
    if (!$name) {
        http_response_code(400);
        echo json_encode(['error' => 'Group name required']);
        return;
    }
    
    // Handle avatar upload
    $avatarUrl = null;
    if (!empty($files['avatar']) && $files['avatar']['error'] === 0) {
        $file = $files['avatar'];
        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $dstDir = __DIR__ . '/../public/uploads/groups';
        if (!is_dir($dstDir)) mkdir($dstDir, 0755, true);
        
        $filename = 'group_' . uniqid() . '.' . $ext;
        move_uploaded_file($file['tmp_name'], "$dstDir/$filename");
        $avatarUrl = '/uploads/groups/' . $filename;
    }

    // ✅ MySQL TIMESTAMP auto handles created_at
    $stmt = $pdo->prepare("
        INSERT INTO groups (name, description, avatar, creator_id)
        VALUES (:name, :desc, :avatar, :creator)
    ");
    $stmt->execute([
        ':name' => $name,
        ':desc' => $description,
        ':avatar' => $avatarUrl,
        ':creator' => $user['id']
    ]);
    
    $groupId = $pdo->lastInsertId();
    
    // Add creator as member
    $pdo->prepare("
        INSERT INTO group_members (group_id, user_id, joined_at)
        VALUES (:group_id, :user_id, UNIX_TIMESTAMP())
    ")->execute([':group_id' => $groupId, ':user_id' => $user['id']]);
    
    http_response_code(201);
    echo json_encode(['success' => true, 'id' => $groupId]);
}

/**
 * Get user's groups
 */
function getUserGroups() {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $stmt = $pdo->prepare("
        SELECT g.*, 
               u.display_name as creator_name,
               (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as members_count,
               (SELECT COUNT(*) FROM messages WHERE group_id = g.id) as messages_count,
               (SELECT content FROM messages WHERE group_id = g.id ORDER BY created_at DESC LIMIT 1) as last_message
        FROM groups g
        LEFT JOIN users u ON g.creator_id = u.id
        INNER JOIN group_members gm ON g.id = gm.group_id
        WHERE gm.user_id = :user_id
        ORDER BY g.created_at DESC
    ");
    $stmt->execute([':user_id' => $user['id']]);
    $groups = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    header('Content-Type: application/json');
    echo json_encode($groups);
}

/**
 * Get group details
 */
function getGroupDetails($groupId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    // Verify membership
    $stmt = $pdo->prepare("SELECT 1 FROM group_members WHERE group_id = :group_id AND user_id = :user_id");
    $stmt->execute([':group_id' => $groupId, ':user_id' => $user['id']]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Not a member of this group']);
        return;
    }
    
    $stmt = $pdo->prepare("
        SELECT g.*, u.display_name as creator_name
        FROM groups g
        LEFT JOIN users u ON g.creator_id = u.id
        WHERE g.id = :id
    ");
    $stmt->execute([':id' => $groupId]);
    $group = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$group) {
        http_response_code(404);
        echo json_encode(['error' => 'Group not found']);
        return;
    }
    
    $stmt = $pdo->prepare("
        SELECT u.id, u.display_name, u.avatar, u.role, gm.joined_at
        FROM users u
        INNER JOIN group_members gm ON u.id = gm.user_id
        WHERE gm.group_id = :group_id
    ");
    $stmt->execute([':group_id' => $groupId]);
    $group['members'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    header('Content-Type: application/json');
    echo json_encode($group);
}

/**
 * Get group messages
 */
function getGroupMessages($groupId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    // Verify membership
    $stmt = $pdo->prepare("SELECT 1 FROM group_members WHERE group_id = :group_id AND user_id = :user_id");
    $stmt->execute([':group_id' => $groupId, ':user_id' => $user['id']]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Not a member of this group']);
        return;
    }
    
    $stmt = $pdo->prepare("
        SELECT m.*, u.display_name as sender_name, u.avatar as sender_avatar
        FROM messages m
        LEFT JOIN users u ON m.from_user = u.id
        WHERE m.group_id = :group_id
        ORDER BY m.created_at ASC
        LIMIT 500
    ");
    $stmt->execute([':group_id' => $groupId]);
    $messages = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Fetch reactions
    foreach ($messages as &$msg) {
        $stmt = $pdo->prepare("
            SELECT mr.reaction, u.display_name, u.id as user_id
            FROM message_reactions mr
            LEFT JOIN users u ON mr.user_id = u.id
            WHERE mr.message_id = :message_id
        ");
        $stmt->execute([':message_id' => $msg['id']]);
        $msg['reactions'] = $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
    
    header('Content-Type: application/json');
    echo json_encode($messages);
}

/**
 * Send group message
 */
function sendGroupMessage($data) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $groupId = $data['group_id'] ?? null;
    $content = trim($data['content'] ?? '');
    
    if (!$groupId || !$content) {
        http_response_code(400);
        echo json_encode(['error' => 'Group ID and content required']);
        return;
    }
    
    // Verify membership
    $stmt = $pdo->prepare("SELECT 1 FROM group_members WHERE group_id = :group_id AND user_id = :user_id");
    $stmt->execute([':group_id' => $groupId, ':user_id' => $user['id']]);
    if (!$stmt->fetch()) {
        http_response_code(403);
        echo json_encode(['error' => 'Not a member of this group']);
        return;
    }

    // ✅ MySQL auto timestamp
    $stmt = $pdo->prepare("
        INSERT INTO messages (from_user, group_id, content)
        VALUES (:from_user, :group_id, :content)
    ");
    $stmt->execute([
        ':from_user' => $user['id'],
        ':group_id' => $groupId,
        ':content' => $content
    ]);
    
    echo json_encode(['success' => true, 'id' => $pdo->lastInsertId()]);
}

/**
 * Join group
 */
function joinGroup($groupId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    try {
        $pdo->prepare("
            INSERT INTO group_members (group_id, user_id, joined_at)
            VALUES (:group_id, :user_id, UNIX_TIMESTAMP())
        ")->execute([':group_id' => $groupId, ':user_id' => $user['id']]);
        echo json_encode(['success' => true]);
    } catch (PDOException $e) {
        http_response_code(400);
        echo json_encode(['error' => 'Already a member']);
    }
}

/**
 * Leave group
 */
function leaveGroup($groupId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $pdo->prepare("
        DELETE FROM group_members 
        WHERE group_id = :group_id AND user_id = :user_id
    ")->execute([':group_id' => $groupId, ':user_id' => $user['id']]);
    
    echo json_encode(['success' => true]);
}

/**
 * Add reaction to message
 */
function addMessageReaction($messageId, $data) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $reaction = $data['reaction'] ?? '';
    $allowedReactions = ['👍', '❤️', '😂', '😮', '😢', '🎉'];
    
    if (!in_array($reaction, $allowedReactions)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid reaction']);
        return;
    }

    try {
        $pdo->prepare("
            INSERT INTO message_reactions (message_id, user_id, reaction)
            VALUES (:message_id, :user_id, :reaction)
        ")->execute([':message_id' => $messageId, ':user_id' => $user['id'], ':reaction' => $reaction]);
        echo json_encode(['success' => true]);
    } catch (PDOException $e) {
        $pdo->prepare("
            DELETE FROM message_reactions 
            WHERE message_id = :message_id AND user_id = :user_id AND reaction = :reaction
        ")->execute([':message_id' => $messageId, ':user_id' => $user['id'], ':reaction' => $reaction]);
        echo json_encode(['success' => true, 'removed' => true]);
    }
}

/**
 * Typing indicators
 */
function setTypingIndicator($data) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }
    
    $conversationId = $data['conversation_id'] ?? '';
    $isTyping = $data['is_typing'] ?? true;
    
    if (!$conversationId) {
        http_response_code(400);
        echo json_encode(['error' => 'Conversation ID required']);
        return;
    }

    if ($isTyping) {
        $pdo->prepare("
            REPLACE INTO typing_indicators (user_id, conversation_id, is_typing, updated_at)
            VALUES (:user_id, :conv_id, 1, UNIX_TIMESTAMP())
        ")->execute([':user_id' => $user['id'], ':conv_id' => $conversationId]);
    } else {
        $pdo->prepare("
            DELETE FROM typing_indicators 
            WHERE user_id = :user_id AND conversation_id = :conv_id
        ")->execute([':user_id' => $user['id'], ':conv_id' => $conversationId]);
    }

    echo json_encode(['success' => true]);
}

/**
 * Get typing indicators
 */
function getTypingIndicators($conversationId) {
    global $pdo;
    
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    // Get recent (10s)
    $stmt = $pdo->prepare("
        SELECT u.id, u.display_name
        FROM typing_indicators ti
        LEFT JOIN users u ON ti.user_id = u.id
        WHERE ti.conversation_id = :conv_id 
          AND ti.updated_at > (UNIX_TIMESTAMP() - INTERVAL 10 SECOND)
          AND ti.user_id != :current_user
    ");
    $stmt->execute([':conv_id' => $conversationId, ':current_user' => $user['id']]);
    $typing = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    header('Content-Type: application/json');
    echo json_encode($typing);
}
