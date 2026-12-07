<?php
// Authentication with JWT tokens (no email functionality)
global $pdo;
require_once __DIR__ . '/env.php';
require_once __DIR__ . '/ProductionJWT.php';
require_once __DIR__ . '/db.php';

use MiuHub\ProductionJWT;

function json_response($data, $code = 200) {
    header('Content-Type: application/json');
    http_response_code($code);
    echo json_encode($data);
    exit;
}

/**
 * Check if user account is suspended
 */
function checkAccountStatus($user) {
    if (!$user) {
        return null;
    }
    
    $accountStatus = $user['account_status'] ?? 'active';
    if ($accountStatus === 'suspended') {
        return [
            'suspended' => true,
            'reason' => $user['suspension_reason'] ?? 'Your account has been suspended',
            'suspendedAt' => $user['suspended_at'] ?? null
        ];
    }
    
    return null;
}

/**
 * Login with JWT tokens
 */
function loginJwt($data) {
    global $pdo;
    $email = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';

    if (!$email || !$password) {
        json_response(['error' => 'Email and password required'], 400);
    }

    if (!str_ends_with($email, '@miuegypt.edu.eg')) {
        json_response(['error' => 'Only @miuegypt.edu.eg email addresses are allowed'], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM users WHERE email = :email LIMIT 1");
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user || !password_verify($password, $user['password_hash'])) {
        json_response(['error' => 'Invalid credentials'], 401);
    }

    $suspensionStatus = checkAccountStatus($user);
    if ($suspensionStatus) {
        json_response([
            'error' => 'Account suspended',
            'suspension' => $suspensionStatus
        ], 403);
    }

    // ✅ Generate JWT tokens
    $accessToken = ProductionJWT::generateAccessToken($user['id'], $user['email'], $user['role'] ?? 'user');
    $refreshToken = ProductionJWT::generateRefreshToken($user['id']);
    $expires = time() + 2592000; // 30 days

    // ✅ Store refresh token in DB (timestamps match MySQL)
    $stmt = $pdo->prepare("
        INSERT INTO refresh_tokens (user_id, token, expires_at, created_at)
        VALUES (:uid, :token, FROM_UNIXTIME(:exp), NOW())
    ");
    $stmt->execute([':uid' => $user['id'], ':token' => $refreshToken, ':exp' => $expires]);

    // ✅ Update user's online status (optional, matches miu_hub.sql)
    try {
        $pdo->prepare("UPDATE users SET is_online = 1, last_seen = NOW() WHERE id = :id")
            ->execute([':id' => $user['id']]);
    } catch (PDOException $e) {
        // Silent fallback if columns not found
    }

    json_response([
        'user' => [
            'id' => $user['id'],
            'email' => $user['email'],
            'displayName' => $user['display_name'],
            'role' => $user['role'] ?? 'user',
            'avatar' => $user['avatar'] ?? null,
            'emailVerified' => (bool)($user['email_verified'] ?? 0)
        ],
        'token' => $accessToken,
        'refreshToken' => $refreshToken
    ]);
}

/**
 * Refresh access token
 */
function refreshAccessToken($data) {
    global $pdo;
    $refreshToken = $data['refreshToken'] ?? '';

    if (!$refreshToken) {
        json_response(['error' => 'Refresh token required'], 400);
    }

    $decoded = ProductionJWT::decode($refreshToken);
    if (!$decoded || ($decoded['type'] ?? '') !== 'refresh') {
        json_response(['error' => 'Invalid refresh token'], 401);
    }

    // Verify token exists and is not expired
    $stmt = $pdo->prepare("
        SELECT * FROM refresh_tokens 
        WHERE user_id = :uid AND token = :token AND expires_at > NOW() 
        LIMIT 1
    ");
    $stmt->execute([':uid' => $decoded['uid'], ':token' => $refreshToken]);
    $stored = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$stored) {
        json_response(['error' => 'Invalid or expired refresh token'], 401);
    }

    // Load user
    $stmt = $pdo->prepare("SELECT id, email, role FROM users WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $decoded['uid']]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$user) {
        json_response(['error' => 'User not found'], 404);
    }

    // Generate a new access token
    $newAccessToken = ProductionJWT::generateAccessToken(
        $user['id'],
        $user['email'],
        $user['role'] ?? 'user'
    );

    json_response(['accessToken' => $newAccessToken]);
}

/**
 * Logout and invalidate refresh token
 */
function logoutJwt($data) {
    global $pdo;
    $refreshToken = $data['refreshToken'] ?? '';

    if ($refreshToken) {
        $pdo->prepare("DELETE FROM refresh_tokens WHERE token = :token")
            ->execute([':token' => $refreshToken]);
    }

    // Update user state (optional, matches MySQL timestamps)
    $user = ProductionJWT::getUserFromHeader();
    if ($user) {
        try {
            $pdo->prepare("
                UPDATE users 
                SET is_online = 0, last_seen = NOW()
                WHERE id = :id
            ")->execute([':id' => $user['id']]);
        } catch (PDOException $e) {
            // Ignore schema issues
        }
    }

    json_response(['message' => 'Logged out successfully']);
}

/**
 * Get current user via JWT
 */
function getUserFromJwt() {
    return ProductionJWT::getUserFromHeader();
}

/**
 * Send real-time admin notification
 */
function sendAdminNotification($action, $userId, $adminId, $data = []) {
    $notificationData = [
        'action' => $action,
        'userId' => $userId,
        'adminId' => $adminId,
        'data' => $data
    ];
    
    realtime_post('/admin-notify', $notificationData);
}

/**
 * Check admin role (superadmin or moderator)
 */
function isAdmin($user) {
    return isset($user['role']) && in_array($user['role'], ['superadmin', 'moderator']);
}

/**
 * Require a logged-in user. Sends 401 and returns null when there is none, so callers do:
 *     $user = auth_require_user();
 *     if (!$user) { return; }
 */
function auth_require_user() {
    $user = getUserFromJwt();
    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return null;
    }
    return $user;
}

/**
 * Require an admin / moderator. Sends 401 or 403 and returns null otherwise.
 */
function auth_require_admin_user() {
    $user = auth_require_user();
    if (!$user) {
        return null;
    }
    if (!isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Admin access required']);
        return null;
    }
    return $user;
}

/**
 * Check if user is super admin
 */
function isSuperAdmin($user) {
    return isset($user['role']) && $user['role'] === 'superadmin';
}

/**
 * Check if user can be managed by current admin
 */
function canManageUser($admin, $targetUser) {
    // Cannot act on superadmin - no one can manage superadmins except themselves (and even then, not through admin panel)
    if ($targetUser['role'] === 'superadmin') {
        return false;
    }
    
    // Cannot act on yourself
    if ($admin['id'] == $targetUser['id']) {
        return false;
    }
    
    return true;
}

/**
 * Check if admin can change roles
 */
function canChangeRoles($admin) {
    return isSuperAdmin($admin);
}
