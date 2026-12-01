<?php
// Simple router for API
declare(strict_types=1);

// Set CORS headers
require_once __DIR__ . '/../src/env.php';

// CORS: allowlist from CORS_ORIGINS (see .env.example); in development any localhost/LAN origin is accepted.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (cors_origin_allowed($origin)) {
    header("Access-Control-Allow-Origin: $origin");
    header("Vary: Origin");
}
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
// X-User-Email is accepted here ONLY so stale/cached frontends don't fail the preflight; the server ignores it.
header("Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept, Authorization, X-User-Email");
header("Access-Control-Max-Age: 86400");

// Allow Chrome Private Network Access (PNA) preflights when requested
if (isset($_SERVER['HTTP_ACCESS_CONTROL_REQUEST_PRIVATE_NETWORK'])) {
    header('Access-Control-Allow-Private-Network: true');
}

header("Content-Type: application/json; charset=utf-8");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}

// ============================================================================
// IMAGE SERVING - Handle uploads routed through .htaccess
// ============================================================================
if (isset($_GET['image'])) {
    $imageName = $_GET['image'];
    $uploadsDir = __DIR__ . '/uploads/';
    $imagePath = $uploadsDir . $imageName;
    
    // Security: Validate path is within uploads directory
    $realImagePath = realpath($imagePath);
    $realUploadsDir = realpath($uploadsDir);
    
    if (!$realImagePath || !$realUploadsDir || !str_starts_with($realImagePath, $realUploadsDir)) {
        http_response_code(403);
        exit('Access denied');
    }
    
    // Check if file exists
    if (!file_exists($realImagePath)) {
        http_response_code(404);
        exit('Image not found');
    }
    
    // Get image info and set proper content type
    $imageInfo = getimagesize($realImagePath);
    if (!$imageInfo) {
        http_response_code(400);
        exit('Invalid image file');
    }
    
    // Set headers for image serving
    header('Content-Type: ' . $imageInfo['mime']);
    header('Content-Length: ' . filesize($realImagePath));
    header('Cache-Control: public, max-age=31536000'); // Cache for 1 year
    header_remove('Content-Type'); // Remove JSON content type
    header('Content-Type: ' . $imageInfo['mime']); // Set image content type
    
    // Output the image
    readfile($realImagePath);
    exit;
}

// Load all core files
require_once __DIR__ . "/../src/db.php";           // ✅ now MySQL version
require_once __DIR__ . "/../src/auth_jwt.php";
require_once __DIR__ . "/../src/posts.php";
require_once __DIR__ . "/../src/messages.php";
require_once __DIR__ . "/../src/comments.php";
require_once __DIR__ . "/../src/likes.php";
require_once __DIR__ . "/../src/reposts.php";
require_once __DIR__ . "/../src/tags.php";
require_once __DIR__ . "/../src/reports.php";
require_once __DIR__ . "/../src/profile.php";
require_once __DIR__ . "/../src/groups.php";
require_once __DIR__ . "/../src/admin.php";
require_once __DIR__ . "/../src/search.php";
require_once __DIR__ . "/../src/events.php";
require_once __DIR__ . "/../src/friends.php";
require_once __DIR__ . "/../src/realtime.php";
require_once __DIR__ . "/../src/lost_found_claims.php";
require_once __DIR__ . "/../src/help_support.php";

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

    if (!str_ends_with($email, '@miuegypt.edu.eg')) {
        json_response(['error' => 'Only @miuegypt.edu.eg email addresses are allowed'], 400);
    }

    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = :email");
    $stmt->execute([':email' => $email]);
    if ($stmt->fetch()) {
        json_response(['error' => 'Email already registered'], 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $pdo->prepare("INSERT INTO users (email, display_name, password_hash, avatar, created_at) VALUES (:email, :name, :hash, :avatar, NOW())");
    $stmt->execute([':email' => $email, ':name' => $displayName, ':hash' => $hash, ':avatar' => 'default_avatar.jpg']);
    $id = (int) $pdo->lastInsertId(); // lastInsertId() is a string; clients compare ids strictly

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
            'avatar' => 'default_avatar.png',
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
    if ($method === 'PUT' && count($pathParts) === 2) { updatePost((int)$pathParts[1], getBody()); exit; }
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
// ADMIN EVENTS ROUTES (NEW)
// ============================================================================
if ($pathParts[0] === 'admin' && count($pathParts) >= 2 && $pathParts[1] === 'events') {
    if ($method === 'POST' && count($pathParts) === 3 && $pathParts[2] === 'create') {
        createAdminEvent(getBody());
        exit;
    }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[2] === 'list') {
        getAdminEvents();
        exit;
    }
    if ($method === 'PUT' && count($pathParts) === 3) {
        updateAdminEvent(intval($pathParts[2]), getBody());
        exit;
    }
    if ($method === 'DELETE' && count($pathParts) === 3) {
        deleteAdminEvent(intval($pathParts[2]));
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

    // GET /api/friends/mutual/{userId}
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[1] === 'mutual') { mutualFriendsController((int)$pathParts[2]); exit; }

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

// ============================================================================
// REPOSTS ROUTES
// ============================================================================
if ($pathParts[0] === 'posts' && count($pathParts) >= 3 && $pathParts[2] === 'repost') {
    if ($method === 'POST' && count($pathParts) === 3) { createRepost((int)$pathParts[1]); exit; }
    if ($method === 'DELETE' && count($pathParts) === 3) { deleteRepost((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'status') { checkRepostStatus((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'count') { getRepostCount((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'info') { getRepostInfo((int)$pathParts[1]); exit; }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'users') { getRepostUsers((int)$pathParts[1]); exit; }
}

if ($pathParts[0] === 'users' && count($pathParts) >= 3 && $pathParts[2] === 'reposts') {
    if ($method === 'GET' && count($pathParts) === 3) { getUserReposts((int)$pathParts[1]); exit; }
}

if ($pathParts[0] === 'tags') {
    if ($method === 'GET' && count($pathParts) === 1) { getAllTags(); exit; }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[1] === 'search') { searchPostsByTag($pathParts[2]); exit; }
}

if ($pathParts[0] === 'reports') {
    if ($method === 'POST') { createReport(getBody()); exit; }
    if ($method === 'PUT' && count($pathParts) === 2) { updateReportStatus((int)$pathParts[1], getBody()); exit; }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[2] === 'post-details') { 
        // Moderation data (author email, report reasons): admins/moderators only.
        $detailsViewer = getUserFromJwt();
        if (!$detailsViewer || !isAdmin($detailsViewer)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'error' => 'Admin access required']);
            exit;
        }
        $postId = (int)$pathParts[1];
        if ($postId <= 0) {
            echo json_encode(['success' => false, 'error' => 'Invalid post ID']);
            exit;
        }
        $result = getPostDetailsForAdmin($postId); 
        echo json_encode($result);
        exit; 
    }
    if ($method === 'GET') { getAllReports(); exit; }
}

// ============================================================================
// LOST & FOUND CLAIMS ROUTES
// ============================================================================
if ($pathParts[0] === 'lost-found-claims') {
    if ($method === 'POST') { createLostFoundClaim(getBody()); exit; }
}

if ($pathParts[0] === 'posts' && count($pathParts) >= 3 && $pathParts[2] === 'lost-found-claims') {
    if ($method === 'GET' && count($pathParts) === 3) { getLostFoundClaims((int)$pathParts[1]); exit; }
    if ($method === 'DELETE' && count($pathParts) === 4 && in_array($pathParts[3], ['found', 'lost'])) { 
        deleteLostFoundClaim((int)$pathParts[1], $pathParts[3]); exit; 
    }
    if ($method === 'GET' && count($pathParts) === 4 && $pathParts[3] === 'status') { 
        checkLostFoundClaimStatus((int)$pathParts[1]); exit; 
    }
}

// ============================================================================
// HELP & SUPPORT CLICKS ROUTES
// ============================================================================
if ($pathParts[0] === 'help-support') {
    // Identity always comes from the verified JWT - never from the request body or headers.
    $authUser = getUserFromJwt();
    if (!$authUser) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Authentication required']);
        exit;
    }
    $uid = (int) $authUser['id'];

    if ($method === 'POST' && count($pathParts) === 1) {
        $body = getBody();
        echo json_encode(addSupportClick((int) ($body['post_id'] ?? 0), $uid));
        exit;
    }
    if ($method === 'GET' && count($pathParts) === 2) {
        echo json_encode(getSupportClicks((int) $pathParts[1]));
        exit;
    }
    if ($method === 'GET' && count($pathParts) === 3 && $pathParts[2] === 'status') {
        echo json_encode(checkUserSupportStatus((int) $pathParts[1], $uid));
        exit;
    }
    if ($method === 'DELETE' && (count($pathParts) === 1 || count($pathParts) === 2)) {
        $postId = count($pathParts) === 2 ? (int) $pathParts[1] : (int) (getBody()['post_id'] ?? 0);
        echo json_encode(removeSupportClick($postId, $uid));
        exit;
    }
}

if ($pathParts[0] === 'profile') {
    if ($method === 'GET' && count($pathParts) === 2) { getUserProfile((int)$pathParts[1]); exit; }
    if ($method === 'PUT' && count($pathParts) === 1) { updateProfile(getBody(), $_FILES); exit; }
    if ($method === 'POST' && count($pathParts) === 3 && $pathParts[2] === 'avatar') { uploadProfilePicture($_FILES); exit; }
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
	    header('Content-Type: application/json');
	    // Searching users/posts requires a logged-in user (prevents anonymous scraping of the user directory).
	    if (!getUserFromJwt()) {
	        http_response_code(401);
	        echo json_encode(['error' => 'Authentication required']);
	        exit;
	    }
	    $query = trim($_GET['q'] ?? '');

	    try {
	        if (!isset($pdo)) {
	            throw new Exception('Database connection not established');
	        }

	        // User search: delegate to dedicated searchUsers implementation
	        if (count($pathParts) === 2 && $pathParts[1] === 'users') {
	            searchUsers($query);
	            exit;
	        }

	        // Main post search endpoint
	        if (count($pathParts) === 1) {
	            $searchQuery = "%$query%";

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

	            $stmt = $pdo->prepare($sql);
	            $stmt->execute([':query' => $searchQuery]);
	            $results = $stmt->fetchAll(PDO::FETCH_ASSOC);

	            // Efficiently load like and comment counts in two aggregate queries
	            $postIds = array_column($results, 'id');
	            $likesMap = [];
	            $commentsMap = [];

	            if (!empty($postIds)) {
	                $placeholders = implode(',', array_fill(0, count($postIds), '?'));

	                try {
	                    $likesStmt = $pdo->prepare("
	                        SELECT post_id, COUNT(*) AS count
	                        FROM likes
	                        WHERE post_id IN ($placeholders)
	                        GROUP BY post_id
	                    ");
	                    $likesStmt->execute($postIds);
	                    foreach ($likesStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
	                        $likesMap[$row['post_id']] = (int)$row['count'];
	                    }

	                    $commentsStmt = $pdo->prepare("
	                        SELECT post_id, COUNT(*) AS count
	                        FROM comments
	                        WHERE post_id IN ($placeholders)
	                        GROUP BY post_id
	                    ");
	                    $commentsStmt->execute($postIds);
	                    foreach ($commentsStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
	                        $commentsMap[$row['post_id']] = (int)$row['count'];
	                    }
	                } catch (Exception $e) {
	                    // On any failure, fall back to default zeros; response
	                    // shape is preserved and search still works.
	                    $likesMap = [];
	                    $commentsMap = [];
	                }
	            }

	            foreach ($results as &$post) {
	                $pid = $post['id'];
	                $post['like_count'] = $likesMap[$pid] ?? 0;
	                $post['comment_count'] = $commentsMap[$pid] ?? 0;
	            }

	            echo json_encode([
	                'success' => true,
	                'data'    => $results,
	                'count'   => count($results),
	            ]);
	            exit;
	        }

	        // Unknown /search variant
	        http_response_code(404);
	        echo json_encode(['success' => false, 'error' => 'Endpoint not found']);

	    } catch (Exception $e) {
	        http_response_code(500);
	        echo json_encode([
	            'success' => false,
	            'error'   => 'Search failed',
	            'message' => $e->getMessage(),
	        ]);
	    }
	    exit;
	}

if ($pathParts[0] === 'admin') {
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'stats') { getDashboardStats(); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'users') { $page = $_GET['page'] ?? 1; getAllUsers((int)$page); exit; }
    if ($method === 'PUT' && count($pathParts) === 4 && $pathParts[1] === 'users' && $pathParts[3] === 'role') { updateUserRole((int)$pathParts[2], getBody()); exit; }
    if ($method === 'POST' && count($pathParts) === 4 && $pathParts[1] === 'users' && $pathParts[3] === 'suspend') { suspendUserAccount((int)$pathParts[2], getBody()); exit; }
    if ($method === 'POST' && count($pathParts) === 4 && $pathParts[1] === 'users' && $pathParts[3] === 'reinstate') { reinstateUserAccount((int)$pathParts[2], getBody()); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'action-logs') { $page = $_GET['page'] ?? 1; getAdminActionLogs((int)$page); exit; }
    if ($method === 'DELETE' && count($pathParts) === 3 && $pathParts[1] === 'users') { deleteUser((int)$pathParts[2]); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'posts') { $page = $_GET['page'] ?? 1; $status = $_GET['status'] ?? 'all'; getAllPosts((int)$page, 50, $status); exit; }
    if ($method === 'PUT' && count($pathParts) === 4 && $pathParts[1] === 'posts' && $pathParts[3] === 'moderate') { moderatePost((int)$pathParts[2], getBody()); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'comments') { $page = $_GET['page'] ?? 1; $status = $_GET['status'] ?? 'all'; getAllComments((int)$page, 50, $status); exit; }
    if ($method === 'PUT' && count($pathParts) === 4 && $pathParts[1] === 'comments' && $pathParts[3] === 'moderate') { moderateComment((int)$pathParts[2], getBody()); exit; }
    if ($method === 'POST' && count($pathParts) === 2 && $pathParts[1] === 'announcement') { sendBulkAnnouncement(getBody()); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'activity') { $page = $_GET['page'] ?? 1; getActivityLogs((int)$page); exit; }
    if ($method === 'GET' && count($pathParts) === 2 && $pathParts[1] === 'analytics') { $period = $_GET['period'] ?? '7d'; getAnalytics($period); exit; }
}

// ============================================================================
// UNKNOWN ROUTE HANDLER
// ============================================================================
http_response_code(404);
echo json_encode(['error' => 'Not Found', 'path' => $path]);