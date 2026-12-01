<?php
// User search functionality
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

/**
 * Search users by name or email
 */
function searchUsers($query = '') {
    global $pdo;

    // Sanitize and trim the query
    $query = trim($query);

    // Require at least 2 characters for meaningful search
    if (strlen($query) < 2) {
        header('Content-Type: application/json');
        echo json_encode([]);
        return;
    }

    // Optional columns that some deployments may not have in schema
    $optionalCols = ['avatar', 'reputation', 'is_online', 'last_seen'];
    $available = [];

    // Try to detect which optional columns actually exist in the 'users' table.
    // If this check fails for any reason, we silently proceed with minimal columns.
    try {
        // Build placeholders and execute safely
        $placeholders = implode(',', array_fill(0, count($optionalCols), '?'));
        $schemaStmt = $pdo->prepare("
            SELECT COLUMN_NAME
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'users'
              AND COLUMN_NAME IN ($placeholders)
        ");
        $schemaStmt->execute($optionalCols);
        $cols = $schemaStmt->fetchAll(PDO::FETCH_COLUMN, 0);
        if (is_array($cols)) {
            // Normalize names (lowercase) for robust checks
            foreach ($cols as $c) {
                $available[] = strtolower($c);
            }
        }
    } catch (\Throwable $e) {
        // If schema introspection is not allowed or fails, assume none of the optional columns exist.
        $available = [];
    }

    // Always select these core columns
    // account_status stays visible to everyone (the UI disables friend requests to suspended users).
    $select = ['id', 'display_name', 'email', 'account_status'];

    // Reason / date / role are moderation data: admins and moderators only.
    $viewer = getUserFromJwt();
    if ($viewer && isAdmin($viewer)) {
        array_push($select, 'role', 'suspension_reason', 'suspended_at');
    }

    // Append optional columns only if present in schema
    foreach ($optionalCols as $col) {
        if (in_array(strtolower($col), $available, true)) {
            $select[] = $col;
        }
    }

    // Build and execute the query
    $sql = "SELECT " . implode(", ", $select) . " FROM users
            WHERE (display_name LIKE :query1 OR email LIKE :query2)
            ORDER BY display_name ASC
            LIMIT 20";

    try {
        $stmt = $pdo->prepare($sql);
        $searchTerm = '%' . $query . '%';
        $stmt->execute([
            ':query1' => $searchTerm,
            ':query2' => $searchTerm
        ]);
    } catch (PDOException $e) {
        error_log("Search query failed: " . $e->getMessage());
        header('Content-Type: application/json');
        http_response_code(500);
        echo json_encode(['error' => 'Search failed']);
        return;
    }
    $results = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Ensure the output always contains the expected keys (with safe defaults)
    foreach ($results as &$result) {
        // Check if user is suspended and remove avatar if so
        if (($result['account_status'] ?? 'active') === 'suspended') {
            $result['avatar'] = null;
            $result['suspended'] = true;
            $result['suspension_reason'] = $result['suspension_reason'] ?? 'Account suspended';
            $result['suspended_at'] = $result['suspended_at'];
        } else {
            // avatar fallback - let frontend handle missing avatars
            if (!array_key_exists('avatar', $result)) {
                $result['avatar'] = null;
            }
        }
        // reputation fallback
        if (!array_key_exists('reputation', $result)) {
            $result['reputation'] = 0;
        }
        // is_online fallback
        if (!array_key_exists('is_online', $result)) {
            $result['is_online'] = 0;
        }
        // last_seen fallback
        if (!array_key_exists('last_seen', $result)) {
            $result['last_seen'] = null;
        }
    }
    unset($result);

    header('Content-Type: application/json');
    echo json_encode($results);
}
