<?php
// Enhanced profile management
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

/**
 * Upload profile picture
 */
function uploadProfilePicture($files) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    if (empty($files['avatar']) || $files['avatar']['error'] !== 0) {
        http_response_code(400);
        echo json_encode(['error' => 'No file uploaded']);
        return;
    }

    $file = $files['avatar'];
    $allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    if (!in_array($file['type'], $allowedTypes)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid file type. Only JPG, PNG, GIF, WEBP allowed']);
        return;
    }

    // Limit file size to 5MB
    if ($file['size'] > 5 * 1024 * 1024) {
        http_response_code(400);
        echo json_encode(['error' => 'File too large. Max 5MB']);
        return;
    }

    $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
    $dstDir = __DIR__ . '/../public/uploads/avatars';
    if (!is_dir($dstDir)) mkdir($dstDir, 0755, true);

    $filename = 'avatar_' . $user['id'] . '_' . time() . '.' . $ext;
    $dstPath = "$dstDir/$filename";

    if (!move_uploaded_file($file['tmp_name'], $dstPath)) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to upload file']);
        return;
    }

    // Delete old avatar if exists
    if (!empty($user['avatar'])) {
        $oldPath = $dstDir . '/' . basename($user['avatar']);
        if (file_exists($oldPath)) @unlink($oldPath);
    }

    // Update database
    $avatarUrl = '/uploads/avatars/' . $filename;
    $pdo->prepare("UPDATE users SET avatar = :avatar WHERE id = :id")
        ->execute([':avatar' => $avatarUrl, ':id' => $user['id']]);

    echo json_encode(['success' => true, 'avatarUrl' => $avatarUrl]);
}

/**
 * Update online status
 */
function updateOnlineStatus($isOnline) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) return;

    // MySQL: use NOW() for last_seen TIMESTAMP compatibility
    $pdo->prepare("UPDATE users SET is_online = :online, last_seen = UNIX_TIMESTAMP() WHERE id = :id")
        ->execute([':online' => $isOnline ? 1 : 0, ':id' => $user['id']]);

    echo json_encode(['success' => true]);
}

/**
 * Get online users
 */
function getOnlineUsers() {
    global $pdo;

    // Consider users online if last seen within 5 minutes
    $stmt = $pdo->query("
        SELECT id, display_name, avatar, role, last_seen
        FROM users
        WHERE is_online = 1 AND last_seen >= DATE_SUB(NOW(), INTERVAL 5 MINUTE)
        ORDER BY last_seen DESC
    ");
    $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json');
    echo json_encode($users);
}

/**
 * Update user profile
 */
function updateProfile($data, $files = []) {
    global $pdo;

    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $bio = $data['bio'] ?? null;
    $major = $data['major'] ?? null;
    $year = $data['year'] ?? null;
    $campus = $data['campus'] ?? null;
    $displayName = $data['displayName'] ?? null;

    $updates = [];
    $params = [':id' => $user['id']];

    if ($bio !== null) {
        $updates[] = "bio = :bio";
        $params[':bio'] = $bio;
    }
    if ($major !== null) {
        $updates[] = "major = :major";
        $params[':major'] = $major;
    }
    if ($year !== null) {
        $updates[] = "year = :year";
        $params[':year'] = $year;
    }
    if ($campus !== null) {
        $updates[] = "campus = :campus";
        $params[':campus'] = $campus;
    }
    if ($displayName !== null) {
        $updates[] = "display_name = :displayName";
        $params[':displayName'] = $displayName;
    }

    if (!empty($updates)) {
        $sql = "UPDATE users SET " . implode(", ", $updates) . " WHERE id = :id";
        $pdo->prepare($sql)->execute($params);
    }

    // Handle avatar upload if present
    if (!empty($files['avatar'])) {
        uploadProfilePicture($files);
        return;
    }

    echo json_encode(['success' => true]);
}

/**
 * Get user profile (public view)
 */
function getUserProfile($userId) {
    global $pdo;

    $stmt = $pdo->prepare("
        SELECT 
            u.id, u.email, u.display_name, u.avatar, u.bio, u.major, u.campus, 
            u.reputation, u.role, u.is_online, u.last_seen, u.created_at,
            (SELECT COUNT(*) FROM posts WHERE author_id = u.id) AS posts_count,
            (SELECT COUNT(*) FROM follows WHERE followed_id = u.id) AS followers_count,
            (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) AS following_count
        FROM users u
        WHERE u.id = :id
        LIMIT 1
    ");
    $stmt->execute([':id' => $userId]);
    $profile = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$profile) {
        http_response_code(404);
        echo json_encode(['error' => 'User not found']);
        return;
    }

    // Check if current user follows this user
    $currentUser = getUserFromJwt();
    if ($currentUser) {
        $stmt = $pdo->prepare("
            SELECT 1 FROM follows 
            WHERE follower_id = :follower AND followed_id = :followed 
            LIMIT 1
        ");
        $stmt->execute([':follower' => $currentUser['id'], ':followed' => $userId]);
        $profile['is_following'] = $stmt->fetch() !== false;
    } else {
        $profile['is_following'] = false;
    }

    header('Content-Type: application/json');
    echo json_encode($profile);
}

/**
 * Get leaderboard
 */
function getLeaderboard($type = 'reputation') {
    global $pdo;

    $validTypes = ['reputation', 'posts', 'followers'];
    if (!in_array($type, $validTypes)) {
        $type = 'reputation';
    }

    $orderBy = match ($type) {
        'reputation' => 'u.reputation DESC',
        'posts' => 'posts_count DESC',
        'followers' => 'followers_count DESC',
        default => 'u.reputation DESC'
    };

    $stmt = $pdo->query("
        SELECT 
            u.id, u.display_name, u.avatar, u.role, u.reputation, u.major, u.year,
            (SELECT COUNT(*) FROM posts WHERE author_id = u.id) AS posts_count,
            (SELECT COUNT(*) FROM follows WHERE followed_id = u.id) AS followers_count,
            (SELECT COUNT(*) FROM comments WHERE user_id = u.id) AS comments_count,
            (SELECT COUNT(*) FROM likes WHERE user_id = u.id) AS likes_given_count
        FROM users u
        ORDER BY {$orderBy}
        LIMIT 50
    ");
    $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($users as $index => &$user) {
        $user['rank'] = $index + 1;
    }

    header('Content-Type: application/json');
    echo json_encode($users);
}

/**
 * Update reputation (internal function, called by other actions)
 */
function updateReputation($userId, $points) {
    global $pdo;

    $pdo->prepare("UPDATE users SET reputation = reputation + :points WHERE id = :id")
        ->execute([':points' => $points, ':id' => $userId]);
}
