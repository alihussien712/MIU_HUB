<?php
// Simple router for API
declare(strict_types=1);

// Set CORS headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept, Authorization, X-User-Email");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Max-Age: 86400");
header("Content-Type: application/json; charset=utf-8");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}

// Load all core files
require_once __DIR__ . "/../src/db.php";           // ✅ now MySQL version
require_once __DIR__ . "/../src/auth_jwt.php";
require_once __DIR__ . "/../src/posts.php";
require_once __DIR__ . "/../src/messages.php";
require_once __DIR__ . "/../src/comments.php";
require_once __DIR__ . "/../src/likes.php";
require_once __DIR__ . "/../src/tags.php";
require_once __DIR__ . "/../src/reports.php";
require_once __DIR__ . "/../src/profile.php";
require_once __DIR__ . "/../src/groups.php";
require_once __DIR__ . "/../src/admin.php";
require_once __DIR__ . "/../src/search.php";
require_once __DIR__ . "/../src/events.php";
require_once __DIR__ . "/../src/friends.php";
require_once __DIR__ . "/../src/realtime.php";

// URL parsing
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$method = $_SERVER['REQUEST_METHOD'];
$base = '/api'; // make sure your frontend API_URL ends with /api

// Locate the '/api' segment in the request URI. This supports both
// requests like '/api/...' (when using a rewrite) and '/path/to/index.php/api/...'
$path = '';
$pos = strpos($uri, $base);
if ($pos !== false) {
    $path = substr($uri, $pos + strlen($base));
} else {
    // If '/api' not present, use the full URI as the path (no trimming)
    $path = $uri;
}
$pathParts = array_values(array_filter(explode('/', $path)));

function getBody(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return $data === null ? $_POST : $data;
}

// Handle root path
if ($path === '/' || $path === '' || empty($pathParts)) {
    echo json_encode(['status' => 'success', 'message' => 'MIU HUB API is running']);
    exit;
}

// ============================================================================
// JWT AUTHENTICATION ROUTES
// ============================================================================
if ($path === '/auth/login' && $method === 'POST') { loginJwt(getBody()); exit; }

if ($path === '/auth/register' && $method === 'POST') {
    // ✅ inline fallback for missing registerJwt
    $data = getBody();
    global $pdo;
    $email = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';
    $displayName = trim($data['displayName'] ?? '');

    if (!$email || !$password || !$displayName) {
        json_response(['error' => 'Email, display name and password required'], 400);
    }

    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = :email");
    $stmt->execute([':email' => $email]);
    if ($stmt->fetch()) {
        json_response(['error' => 'Email already registered'], 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $pdo->prepare("INSERT INTO users (email, display_name, password_hash, created_at) VALUES (:email, :name, :hash, NOW())");
    $stmt->execute([':email' => $email, ':name' => $displayName, ':hash' => $hash]);
    $id = $pdo->lastInsertId();

    // Auto-login after registration
    $accessToken = \MiuHub\ProductionJWT::generateAccessToken($id, $email, 'user');
    $refreshToken = \MiuHub\ProductionJWT::generateRefreshToken($id);

    $pdo->prepare("INSERT INTO refresh_tokens (user_id, token, expires_at, created_at) VALUES (:uid, :token, FROM_UNIXTIME(:exp), NOW())")
        ->execute([':uid' => $id, ':token' => $refreshToken, ':exp' => time() + 2592000]);

    json_response([
        'user' => [
            'id' => $id,
            'email' => $email,
            'displayName' => $displayName,
            'role' => 'user',
            'emailVerified' => false
        ],
        'token' => $accessToken,
        'refreshToken' => $refreshToken
    ]);
    exit;
}

if ($path === '/auth/refresh' && $method === 'POST') { refreshAccessToken(getBody()); exit; }
if ($path === '/auth/logout' && $method === 'POST') { logoutJwt(getBody()); exit; }

// Optional (if not implemented)
if ($path === '/auth/verify-email' || $path === '/auth/forgot-password' || $path === '/auth/reset-password') {
    json_response(['error' => 'Endpoint not implemented in this build'], 501);
}


// ============================================================================
// POSTS ROUTES
// ============================================================================
if ($pathParts[0] === 'posts') {
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'trending') { getTrendingPosts(); exit; }
    if ($method === 'GET' && count($pathParts) === 1) { getPosts(); exit; }
    if ($method === 'POST' && count($pathParts) === 1) { createPost($_POST, $_FILES ?? []); exit; }
    if ($method === 'GET' && count($pathParts) === 2) { getPost((int)$pathParts[1]); exit; }
    if ($method === 'DELETE' && count($pathParts) === 2) { deletePost((int)$pathParts[1]); exit; }
}

// ============================================================================
// EVENTS ROUTES
// ============================================================================
if ($pathParts[0] === 'events') {
    if ($method === 'GET' && (count($pathParts) === 1 || (count($pathParts) === 2 && $pathParts[1] === 'upcoming'))) {
        getUpcomingEvents();
        exit;
    }
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'create') {
        createEvent(getBody());
        exit;
    }
}

// ============================================================================
// FRIENDS ROUTES (Phase 1) - exact endpoints
// ============================================================================
if ($pathParts[0] === 'friends') {
    // POST /api/friends/request
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'request') { sendFriendRequestController(getBody()); exit; }

    // POST /api/friends/request/{id}/accept
    if ($method === 'POST' && count($pathParts) === 4 && $pathParts[1] === 'request' && $pathParts[3] === 'accept') { acceptFriendRequestController((int)$pathParts[2]); exit; }

    // POST /api/friends/request/{id}/reject
    if ($method === 'POST' && count($pathParts) === 4 && $pathParts[1] === 'request' && $pathParts[3] === 'reject') { rejectFriendRequestController((int)$pathParts[2]); exit; }

    // POST /api/friends/request/{id}/cancel
    if ($method === 'POST' && count($pathParts) === 4 && $pathParts[1] === 'request' && $pathParts[3] === 'cancel') { cancelFriendRequestController((int)$pathParts[2]); exit; }

    // DELETE /api/friends/{friendId}
    if ($method === 'DELETE' && count($pathParts) === 2) { removeFriendController((int)$pathParts[1]); exit; }

    // GET /api/friends/status/{userId}
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[1] === 'status') { friendshipStatusController((int)$pathParts[2]); exit; }

    // GET /api/friends/list
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'list') { listFriendsController(); exit; }

    // GET /api/friends/requests/incoming
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[1] === 'requests' && $pathParts[2] === 'incoming') { incomingRequestsController(); exit; }

    // GET /api/friends/requests/outgoing
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[1] === 'requests' && $pathParts[2] === 'outgoing') { outgoingRequestsController(); exit; }
}

// ============================================================================
// REALTIME SSE STREAM (Phase 2)
// ============================================================================
if ($pathParts[0] === 'realtime') {
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'stream') { streamEvents(); exit; }
}

// ============================================================================
// MESSAGES ROUTES
// ============================================================================
if ($pathParts[0] === 'messages') {
    if ($method === 'GET') {
        if (count($pathParts) === 1) { getConversations(); exit; }
        if (count($pathParts) === 3 && $pathParts[1] === 'thread') { getThread((int)$pathParts[2]); exit; }
        if (count($pathParts) === 2 && $pathParts[1] === 'stream') { streamMessages(); exit; }
        if (count($pathParts) === 2 && $pathParts[1] === 'unread-count') { getUnreadCount(); exit; }
    }
    if ($method === 'POST') { sendMessage(getBody()); exit; }
    if ($method === 'PUT' && count($pathParts) === 2 && $pathParts[1] === 'mark-read') { markMessagesAsRead(getBody()); exit; }
}

// ============================================================================
// COMMENTS, LIKES, TAGS, REPORTS, PROFILE, GROUPS, REACTIONS, TYPING INDICATORS
// ============================================================================
if ($pathParts[0] === 'comments') {
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'add') { addCommentRealtime(); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'list') { listCommentsRealtime(); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'count') { getRealtimeCommentCount(); exit; }
    if ($method === 'GET' && count($pathParts) === 2) { getComments((int)$pathParts[1]); exit; }
    if ($method === 'POST') { createComment(getBody()); exit; }
    if ($method === 'DELETE' && count($pathParts) === 2) { deleteComment((int)$pathParts[1]); exit; }
}

if ($pathParts[0] === 'likes') {
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'toggle') { toggleLikeRealtime(); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'status') { getRealtimeLikeStatus(); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'count') { getRealtimeLikeCount(); exit; }
    if ($method === 'POST' && count($pathParts) === 2) { toggleLike((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 2) { getLikes((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[2] === 'status') { checkLikeStatus((int)$pathParts[1]); exit; }
}

if ($pathParts[0] === 'tags') {
    if ($method === 'GET' && count($pathParts) === 1) { getAllTags(); exit; }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[1] === 'search') { searchPostsByTag($pathParts[2]); exit; }
}

if ($pathParts[0] === 'reports') {
    if ($method === 'POST') { createReport(getBody()); exit; }
    if ($method === 'GET') { getAllReports(); exit; }
    if ($method === 'PUT' && count($pathParts) === 2) { updateReportStatus((int)$pathParts[1], getBody()); exit; }
}

if ($pathParts[0] === 'profile') {
    if ($method === 'GET' && count($pathParts) === 2) { getUserProfile((int)$pathParts[1]); exit; }
    if ($method === 'PUT' && count($pathParts) === 1) { updateProfile(getBody(), $_FILES); exit; }
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'avatar') { uploadProfilePicture($_FILES); exit; }
    if ($method === 'PUT' && count($pathParts) === 2 && $pathParts[1] === 'online') { $data = getBody(); updateOnlineStatus($data['online'] ?? true); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'online') { getOnlineUsers(); exit; }
}

if ($pathParts[0] === 'groups') {
    if ($method === 'GET' && count($pathParts) === 1) { getUserGroups(); exit; }
    if ($method === 'POST' && count($pathParts) === 1) { createGroup(getBody(), $_FILES); exit; }
    if ($method === 'GET' && count($pathParts) === 2) { getGroupDetails((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[2] === 'messages') { getGroupMessages((int)$pathParts[1]); exit; }
    if ($method === 'POST' && count($pathParts) === 3 && $pathParts[2] === 'messages') { $data = getBody(); $data['group_id'] = (int)$pathParts[1]; sendGroupMessage($data); exit; }
    if ($method === 'POST' && count($pathParts) === 3 && $pathParts[2] === 'join') { joinGroup((int)$pathParts[1]); exit; }
    if ($method === 'POST' && count($pathParts) === 3 && $pathParts[2] === 'leave') { leaveGroup((int)$pathParts[1]); exit; }
}

if ($pathParts[0] === 'message-reactions' && $method === 'POST' && count($pathParts) === 2) {
    addMessageReaction((int)$pathParts[1], getBody()); exit;
}

if ($pathParts[0] === 'typing') {
    if ($method === 'POST') { setTypingIndicator(getBody()); exit; }
    if ($method === 'GET' && count($pathParts) === 2) { getTypingIndicators($pathParts[1]); exit; }
}

// ============================================================================
// LEADERBOARD, ONLINE USERS, SEARCH, ADMIN ROUTES
// ============================================================================
if ($pathParts[0] === 'leaderboard' && $method === 'GET') {
    $type = $_GET['type'] ?? 'reputation';
    getLeaderboard($type);
    exit;
}

if ($pathParts[0] === 'online-users' && $method === 'GET') {
    getOnlineUsers();
    exit;
}

if ($pathParts[0] === 'search') {
    // Set error reporting for this script
    error_reporting(E_ALL);
    ini_set('display_errors', 1);
    
    header('Content-Type: application/json');
    $query = trim($_GET['q'] ?? '');
    
    // Log the request
    error_log("Search request received. Query: " . $query);
    error_log("Request URI: " . $_SERVER['REQUEST_URI']);
    error_log("Request Method: " . $_SERVER['REQUEST_METHOD']);
    
    try {
        // Check database connection
        if (!isset($pdo)) {
            error_log("Database connection is not established");
            throw new Exception('Database connection not established');
        }
        
        // Test the database connection
        try {
            $pdo->query('SELECT 1');
        } catch (PDOException $e) {
            error_log("Database connection test failed: " . $e->getMessage());
            throw new Exception('Database connection test failed: ' . $e->getMessage());
        }
        
        // Check if this is a user search
        if (count($pathParts) === 2 && $pathParts[1] === 'users') {
            searchUsers($query);
            exit;
        }
        
        // Check if this is a post search (main search endpoint)
        if (count($pathParts) === 1) {
            // Check if required tables exist with more detailed logging
            $tables = ['posts', 'users'];
            $missingTables = [];
            $allTables = [];
            
            // First, get all tables in the database
            try {
                $result = $pdo->query("SHOW TABLES");
                $allTables = $result->fetchAll(PDO::FETCH_COLUMN);
                error_log("Available tables: " . print_r($allTables, true));
                
                foreach ($tables as $table) {
                    if (!in_array($table, $allTables)) {
                        $missingTables[] = $table;
                    }
                }
                
                if (!empty($missingTables)) {
                    error_log("Missing tables: " . print_r($missingTables, true));
                    throw new Exception('Required database tables are missing: ' . implode(', ', $missingTables));
                }
                
            } catch (PDOException $e) {
                error_log("Error checking tables: " . $e->getMessage());
                throw new Exception('Error checking database tables: ' . $e->getMessage());
            }
            
            // Simple search query that works with the basic schema
            $searchQuery = "%$query%";
            
            // First, log the columns in the posts and users tables for debugging
            try {
                $columns = $pdo->query("SHOW COLUMNS FROM posts")->fetchAll(PDO::FETCH_COLUMN);
                error_log("Columns in posts table: " . print_r($columns, true));
                
                $columns = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_COLUMN);
                error_log("Columns in users table: " . print_r($columns, true));
            } catch (Exception $e) {
                error_log("Error getting column info: " . $e->getMessage());
            }
            
            // Build the query with error handling
            try {
                $sql = "
                    SELECT p.*, 
                           u.display_name as author_name, 
                           '' as author_avatar
                    FROM posts p
                    JOIN users u ON p.author_id = u.id
                    WHERE p.description LIKE :query 
                       OR p.title LIKE :query
                    ORDER BY p.created_at DESC
                    LIMIT 50
                ";
                
                error_log("Executing SQL: " . str_replace("\n", " ", $sql));
                error_log("With params: " . print_r([':query' => $searchQuery], true));
                
            } catch (Exception $e) {
                error_log("Error building query: " . $e->getMessage());
                throw new Exception('Error building search query: ' . $e->getMessage());
            }
            
            $stmt = $pdo->prepare($sql);
            $stmt->execute([':query' => $searchQuery]);
            $results = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Add like and comment counts if the tables exist
            foreach ($results as &$post) {
                try {
                    $stmt = $pdo->prepare("SELECT COUNT(*) as count FROM likes WHERE post_id = :post_id");
                    $stmt->execute([':post_id' => $post['id']]);
                    $post['like_count'] = (int)$stmt->fetch()['count'];
                    
                    $stmt = $pdo->prepare("SELECT COUNT(*) as count FROM comments WHERE post_id = :post_id");
                    $stmt->execute([':post_id' => $post['id']]);
                    $post['comment_count'] = (int)$stmt->fetch()['count'];
                } catch (Exception $e) {
                    // If there's an error (e.g., table doesn't exist), set default values
                    $post['like_count'] = 0;
                    $post['comment_count'] = 0;
                }
            }
            
            echo json_encode([
                'success' => true,
                'data' => $results,
                'count' => count($results)
            ]);
            exit;
        }
        
        // If we get here, the endpoint doesn't exist
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Endpoint not found']);
        
    } catch (Exception $e) {
        error_log("Search error: " . $e->getMessage());
        error_log("Stack trace: " . $e->getTraceAsString());
        
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'error' => 'Search failed',
            'message' => $e->getMessage(),
            'trace' => $e->getTraceAsString()
        ]);
    }
    exit;
}

if ($pathParts[0] === 'admin') {
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'stats') { getDashboardStats(); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'users') { $page = $_GET['page'] ?? 1; getAllUsers((int)$page); exit; }
    if ($method === 'PUT' && count($pathParts) === 4 && $pathParts[1] === 'users' && $pathParts[3] === 'role') { updateUserRole((int)$pathParts[2], getBody()); exit; }
    if ($method === 'POST' && count($pathParts) === 4 && $pathParts[1] === 'users' && $pathParts[3] === 'suspend') { suspendUser((int)$pathParts[2], getBody()); exit; }
    if ($method === 'DELETE' && count($pathParts) === 3 && $pathParts[1] === 'users') { deleteUser((int)$pathParts[2]); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'posts') { $page = $_GET['page'] ?? 1; $status = $_GET['status'] ?? 'all'; getAllPosts((int)$page, 50, $status); exit; }
    if ($method === 'PUT' && count($pathParts) === 4 && $pathParts[1] === 'posts' && $pathParts[3] === 'moderate') { moderatePost((int)$pathParts[2], getBody()); exit; }
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'announcement') { sendBulkAnnouncement(getBody()); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'activity') { $page = $_GET['page'] ?? 1; getActivityLogs((int)$page); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'analytics') { $period = $_GET['period'] ?? '7d'; getAnalytics($period); exit; }
}

// ============================================================================
// UNKNOWN ROUTE HANDLER
// ============================================================================
http_response_code(404);
echo json_encode(['error' => 'Not Found', 'path' => $path]);