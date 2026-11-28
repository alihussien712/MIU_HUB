<?php
// Friend system (Phase 1)
// Provides endpoints and a small FriendService to manage friend requests and friendships.
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';
// realtime helper (Phase 2) - optional, additive only
if (file_exists(__DIR__ . '/realtime.php')) require_once __DIR__ . '/realtime.php';

class FriendService {
    private $pdo;

    public function __construct(PDO $pdo) {
        $this->pdo = $pdo;
    }

    public function userExists(int $id): bool {
        $stmt = $this->pdo->prepare("SELECT id FROM users WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $id]);
        return (bool)$stmt->fetch();
    }

    public function areFriends(int $a, int $b): bool {
        $aa = min($a, $b);
        $bb = max($a, $b);
        $stmt = $this->pdo->prepare("SELECT id FROM friendships WHERE user_a = :a AND user_b = :b LIMIT 1");
        $stmt->execute([':a' => $aa, ':b' => $bb]);
        return (bool)$stmt->fetch();
    }

    public function getPendingRequestBetween(int $a, int $b) {
        // Use unique placeholder names to avoid PDO named-parameter reuse issues
        $sql = "SELECT * FROM friend_requests WHERE (requester_id = :a1 AND recipient_id = :b1) OR (requester_id = :b2 AND recipient_id = :a2) LIMIT 1";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':a1' => $a, ':b1' => $b, ':b2' => $b, ':a2' => $a]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function createRequest(int $requester, int $recipient) {
        $stmt = $this->pdo->prepare("INSERT INTO friend_requests (requester_id, recipient_id, status, created_at) VALUES (:r, :s, 'pending', NOW())");
        $stmt->execute([':r' => $requester, ':s' => $recipient]);
        $id = $this->pdo->lastInsertId();
        $stmt = $this->pdo->prepare("SELECT id, requester_id, recipient_id, status, created_at FROM friend_requests WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $id]);
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }

    public function acceptRequest(int $requestId) {
        $this->pdo->beginTransaction();
        try {
            $stmt = $this->pdo->prepare("SELECT * FROM friend_requests WHERE id = :id LIMIT 1 FOR UPDATE");
            $stmt->execute([':id' => $requestId]);
            $req = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$req) { $this->pdo->rollBack(); return null; }

            if ($req['status'] !== 'pending') { $this->pdo->rollBack(); return $req; }

            // mark accepted
            $this->pdo->prepare("UPDATE friend_requests SET status = 'accepted' WHERE id = :id")->execute([':id' => $requestId]);

            $a = min((int)$req['requester_id'], (int)$req['recipient_id']);
            $b = max((int)$req['requester_id'], (int)$req['recipient_id']);

            $stmt = $this->pdo->prepare("SELECT id FROM friendships WHERE user_a = :a AND user_b = :b LIMIT 1");
            $stmt->execute([':a' => $a, ':b' => $b]);
            if (!$stmt->fetch()) {
                $this->pdo->prepare("INSERT INTO friendships (user_a, user_b, created_at) VALUES (:a, :b, NOW())")->execute([':a' => $a, ':b' => $b]);
            }

            $this->pdo->commit();
            return $req;
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) $this->pdo->rollBack();
            throw $e;
        }
    }

    public function updateRequestStatus(int $requestId, string $status) {
        $stmt = $this->pdo->prepare("SELECT * FROM friend_requests WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $requestId]);
        $req = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$req) return null;
        $this->pdo->prepare("UPDATE friend_requests SET status = :status WHERE id = :id")->execute([':status' => $status, ':id' => $requestId]);
        return $req;
    }

    public function cancelRequest(int $requestId) {
        return $this->updateRequestStatus($requestId, 'cancelled');
    }

    public function removeFriendship(int $userId, int $otherId): bool {
        $a = min($userId, $otherId);
        $b = max($userId, $otherId);
        $stmt = $this->pdo->prepare("SELECT id FROM friendships WHERE user_a = :a AND user_b = :b LIMIT 1");
        $stmt->execute([':a' => $a, ':b' => $b]);
        $found = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$found) return false;
        $this->pdo->prepare("DELETE FROM friendships WHERE id = :id")->execute([':id' => $found['id']]);
        return true;
    }

    public function friendshipStatus(int $me, int $other): string {
        if ($this->areFriends($me, $other)) return 'friend';
        $stmt = $this->pdo->prepare("SELECT * FROM friend_requests WHERE requester_id = :me AND recipient_id = :other AND status = 'pending' LIMIT 1");
        $stmt->execute([':me' => $me, ':other' => $other]);
        if ($stmt->fetch()) return 'pending_sent';
        $stmt = $this->pdo->prepare("SELECT * FROM friend_requests WHERE requester_id = :other AND recipient_id = :me AND status = 'pending' LIMIT 1");
        $stmt->execute([':me' => $me, ':other' => $other]);
        if ($stmt->fetch()) return 'pending_received';
        return 'none';
    }

    public function listFriends(int $me) {
        // Use UNION of two queries for reliability across MySQL versions/environments
        $sql = "(
            SELECT u.id, u.display_name, u.email, u.avatar, f.created_at
            FROM friendships f
            JOIN users u ON u.id = f.user_b
            WHERE f.user_a = :me1
        )
        UNION
        (
            SELECT u.id, u.display_name, u.email, u.avatar, f.created_at
            FROM friendships f
            JOIN users u ON u.id = f.user_a
            WHERE f.user_b = :me2
        )
        ORDER BY created_at DESC";

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([':me1' => $me, ':me2' => $me]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function incomingRequests(int $me) {
        $stmt = $this->pdo->prepare("SELECT fr.id, fr.requester_id, fr.recipient_id, fr.status, fr.created_at, u.display_name, u.email, u.avatar FROM friend_requests fr JOIN users u ON fr.requester_id = u.id WHERE fr.recipient_id = :me AND fr.status = 'pending' ORDER BY fr.created_at DESC");
        $stmt->execute([':me' => $me]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function outgoingRequests(int $me) {
        $stmt = $this->pdo->prepare("SELECT fr.id, fr.requester_id, fr.recipient_id, fr.status, fr.created_at, u.display_name, u.email, u.avatar FROM friend_requests fr JOIN users u ON fr.recipient_id = u.id WHERE fr.requester_id = :me AND fr.status = 'pending' ORDER BY fr.created_at DESC");
        $stmt->execute([':me' => $me]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function mutualFriends(int $userA, int $userB) {
        // Get friends of user A
        $friendsA = [];
        $sqlA = "(
            SELECT u.id, u.display_name, u.email, u.avatar, f.created_at
            FROM friendships f
            JOIN users u ON u.id = f.user_b
            WHERE f.user_a = :me1
        )
        UNION
        (
            SELECT u.id, u.display_name, u.email, u.avatar, f.created_at
            FROM friendships f
            JOIN users u ON u.id = f.user_a
            WHERE f.user_b = :me2
        )";
        $stmt = $this->pdo->prepare($sqlA);
        $stmt->execute([':me1' => $userA, ':me2' => $userA]);
        $friendsA = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Get friends of user B
        $friendsB = [];
        $stmt = $this->pdo->prepare($sqlA);
        $stmt->execute([':me1' => $userB, ':me2' => $userB]);
        $friendsB = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Find mutual friends by comparing IDs
        $mutualFriends = [];
        $friendIdsA = array_column($friendsA, 'id');
        $friendIdsB = array_column($friendsB, 'id');
        
        foreach ($friendsA as $friend) {
            if (in_array($friend['id'], $friendIdsB)) {
                $mutualFriends[] = $friend;
            }
        }
        
        // Sort by created_at DESC
        usort($mutualFriends, function($a, $b) {
            return strtotime($b['created_at']) - strtotime($a['created_at']);
        });
        
        return $mutualFriends;
    }
}

// Helper: resolve current user (same approach as messages/profile)
function friends_current_user() {
    $user = getUserFromJwt();
    if ($user) return $user;
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $userEmail = $headers['X-User-Email'] ?? $_SERVER['HTTP_X_USER_EMAIL'] ?? null;
    global $pdo;
    if ($userEmail) {
        $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ? LIMIT 1");
        $stmt->execute([$userEmail]);
        $foundUser = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($foundUser) return $foundUser;
    }
    return null;
}

function friend_json_response($data, $code = 200) {
    header('Content-Type: application/json');
    http_response_code($code);
    echo json_encode($data);
    exit;
}

// Controller functions required by router
function sendFriendRequestController($body) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $recipientId = isset($body['recipient_id']) ? (int)$body['recipient_id'] : 0;
    if (!$recipientId) return friend_json_response(['success' => false, 'message' => 'recipient_id required'], 400);
    if ($recipientId === (int)$user['id']) return friend_json_response(['success' => false, 'message' => 'Cannot send request to yourself'], 400);

    $service = new FriendService($pdo);
    if (!$service->userExists($recipientId)) return friend_json_response(['success' => false, 'message' => 'Recipient not found'], 404);
    if ($service->areFriends((int)$user['id'], $recipientId)) return friend_json_response(['success' => false, 'message' => 'Already friends'], 409);

    $existing = $service->getPendingRequestBetween((int)$user['id'], $recipientId);
    if ($existing && $existing['status'] === 'pending') {
        // if existing is incoming (other requested me), auto accept
        if ((int)$existing['requester_id'] === $recipientId && (int)$existing['recipient_id'] === (int)$user['id']) {
            $service->acceptRequest((int)$existing['id']);
            // publish accept to both users (best-effort)
            try {
                if (function_exists('publishEvent')) {
                    $a = min((int)$existing['requester_id'], (int)$existing['recipient_id']);
                    $b = max((int)$existing['requester_id'], (int)$existing['recipient_id']);
                    $stmt = $pdo->prepare("SELECT id FROM friendships WHERE user_a = :a AND user_b = :b LIMIT 1");
                    $stmt->execute([':a' => $a, ':b' => $b]);
                    $fidRow = $stmt->fetch(PDO::FETCH_ASSOC);
                    $fid = $fidRow ? (int)$fidRow['id'] : null;
                    $payload = ['request_id' => (int)$existing['id'], 'friendship_id' => $fid, 'users' => [(int)$existing['requester_id'], (int)$existing['recipient_id']]];
                    publishEvent('friend_request_accepted', $payload, (int)$existing['requester_id']);
                    publishEvent('friend_request_accepted', $payload, (int)$existing['recipient_id']);
                }
            } catch (Throwable $e) { }

            return friend_json_response(['success' => true, 'message' => 'Request auto-accepted', 'data' => ['status' => 'accepted']]);
        }
        return friend_json_response(['success' => false, 'message' => 'Pending request already exists'], 409);
    }

    $created = $service->createRequest((int)$user['id'], $recipientId);
    // Publish realtime event to recipient (best-effort)
    try {
        if (function_exists('publishEvent')) {
            $payload = [
                'request' => $created,
                'requester' => [
                    'id' => (int)$user['id'],
                    'display_name' => $user['display_name'] ?? null,
                    'email' => $user['email'] ?? null,
                    'avatar' => $user['avatar'] ?? null,
                ]
            ];
            publishEvent('friend_request_sent', $payload, (int)$recipientId);
        }
    } catch (Throwable $e) { }

    return friend_json_response(['success' => true, 'message' => 'Friend request sent', 'data' => $created], 200);
}

function acceptFriendRequestController($id) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    $stmt = $pdo->prepare("SELECT * FROM friend_requests WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $id]);
    $req = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$req) return friend_json_response(['success' => false, 'message' => 'Request not found'], 404);
    if ((int)$req['recipient_id'] !== (int)$user['id']) return friend_json_response(['success' => false, 'message' => 'Only recipient can accept the request'], 403);
    if ($req['status'] !== 'pending') return friend_json_response(['success' => false, 'message' => 'Request not pending'], 400);

    $service->acceptRequest((int)$id);
    // publish accept to both users (best-effort)
    try {
        if (function_exists('publishEvent')) {
            $a = min((int)$req['requester_id'], (int)$req['recipient_id']);
            $b = max((int)$req['requester_id'], (int)$req['recipient_id']);
            $stmt = $pdo->prepare("SELECT id FROM friendships WHERE user_a = :a AND user_b = :b LIMIT 1");
            $stmt->execute([':a' => $a, ':b' => $b]);
            $fidRow = $stmt->fetch(PDO::FETCH_ASSOC);
            $fid = $fidRow ? (int)$fidRow['id'] : null;
            $payload = ['request_id' => (int)$id, 'friendship_id' => $fid, 'users' => [(int)$req['requester_id'], (int)$req['recipient_id']]];
            publishEvent('friend_request_accepted', $payload, (int)$req['requester_id']);
            publishEvent('friend_request_accepted', $payload, (int)$req['recipient_id']);
        }
    } catch (Throwable $e) { }

    return friend_json_response(['success' => true, 'message' => 'Friend request accepted']);
}

function rejectFriendRequestController($id) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $stmt = $pdo->prepare("SELECT * FROM friend_requests WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $id]);
    $req = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$req) return friend_json_response(['success' => false, 'message' => 'Request not found'], 404);
    if ((int)$req['recipient_id'] !== (int)$user['id']) return friend_json_response(['success' => false, 'message' => 'Only recipient can reject the request'], 403);
    if ($req['status'] !== 'pending') return friend_json_response(['success' => false, 'message' => 'Request not pending'], 400);

    $service = new FriendService($pdo);
    $service->updateRequestStatus((int)$id, 'rejected');
    // notify requester that their request was rejected (best-effort)
    try {
        if (function_exists('publishEvent')) {
            $payload = ['request_id' => (int)$id, 'recipient_id' => (int)$user['id']];
            publishEvent('friend_request_rejected', $payload, (int)$req['requester_id']);
        }
    } catch (Throwable $e) { }

    return friend_json_response(['success' => true, 'message' => 'Friend request rejected']);
}

function cancelFriendRequestController($id) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $stmt = $pdo->prepare("SELECT * FROM friend_requests WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $id]);
    $req = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$req) return friend_json_response(['success' => false, 'message' => 'Request not found'], 404);
    if ((int)$req['requester_id'] !== (int)$user['id']) return friend_json_response(['success' => false, 'message' => 'Only requester can cancel the request'], 403);
    if ($req['status'] !== 'pending') return friend_json_response(['success' => false, 'message' => 'Only pending requests can be cancelled'], 400);

    $service = new FriendService($pdo);
    $service->cancelRequest((int)$id);
    // notify recipient that requester cancelled (best-effort)
    try {
        if (function_exists('publishEvent')) {
            $payload = ['request_id' => (int)$id, 'requester_id' => (int)$user['id']];
            publishEvent('friend_request_cancelled', $payload, (int)$req['recipient_id']);
        }
    } catch (Throwable $e) { }

    return friend_json_response(['success' => true, 'message' => 'Friend request cancelled']);
}

function removeFriendController($friendId) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    $removed = $service->removeFriendship((int)$user['id'], (int)$friendId);
    if (!$removed) return friend_json_response(['success' => false, 'message' => 'Friendship not found'], 404);
    // notify the removed user (best-effort)
    try {
        if (function_exists('publishEvent')) {
            $payload = ['removed_by' => (int)$user['id'], 'friend_id' => (int)$friendId];
            publishEvent('friend_removed', $payload, (int)$friendId);
        }
    } catch (Throwable $e) { }

    return friend_json_response(['success' => true, 'message' => 'Friend removed']);
}

function friendshipStatusController($otherId) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    if (!$service->userExists((int)$otherId)) return friend_json_response(['success' => false, 'message' => 'User not found'], 404);
    $status = $service->friendshipStatus((int)$user['id'], (int)$otherId);
    return friend_json_response(['success' => true, 'message' => 'Status retrieved', 'data' => ['status' => $status]]);
}

function listFriendsController() {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    $list = $service->listFriends((int)$user['id']);
    return friend_json_response(['success' => true, 'message' => 'Friends list', 'data' => $list]);
}

function mutualFriendsController($targetUserId) {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    if (!$service->userExists((int)$targetUserId)) {
        return friend_json_response(['success' => false, 'message' => 'Target user not found'], 404);
    }

    $mutualFriends = $service->mutualFriends((int)$user['id'], (int)$targetUserId);
    return friend_json_response(['success' => true, 'message' => 'Mutual friends', 'data' => $mutualFriends]);
}

function incomingRequestsController() {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    $list = $service->incomingRequests((int)$user['id']);
    return friend_json_response(['success' => true, 'message' => 'Incoming requests', 'data' => $list]);
}

function outgoingRequestsController() {
    global $pdo;
    $user = friends_current_user();
    if (!$user) return friend_json_response(['success' => false, 'message' => 'Authentication required'], 401);

    $service = new FriendService($pdo);
    $list = $service->outgoingRequests((int)$user['id']);
    return friend_json_response(['success' => true, 'message' => 'Outgoing requests', 'data' => $list]);
}

?>