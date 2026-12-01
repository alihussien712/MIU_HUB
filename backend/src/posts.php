<?php
global $pdo;
require_once __DIR__ . '/db.php';

/**
 * Helper: Enrich posts with repost metadata
 */
function enrichPostsWithRepostData(&$posts, $profileUserId = null) {
    global $pdo;

    // Emails are PII: only moderators/admins may see them in feed payloads.
    $viewer = function_exists('getUserFromJwt') ? getUserFromJwt() : null;
    $canSeeEmail = $viewer && isAdmin($viewer);

    foreach ($posts as &$post) {
        $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
        
        // Enrich with author profile information including avatar
        $authorStmt = $pdo->prepare("
            SELECT u.display_name, u.email, u.avatar, u.account_status
            FROM users u
            WHERE u.id = :author_id
            LIMIT 1
        ");
        $authorStmt->execute([':author_id' => $post['author_id']]);
        $authorInfo = $authorStmt->fetch(PDO::FETCH_ASSOC);
        
        if ($authorInfo) {
            $post['author_name'] = $authorInfo['display_name'];
            $post['author_email'] = $canSeeEmail ? $authorInfo['email'] : null;
            // Remove avatar for suspended users
            if (($authorInfo['account_status'] ?? 'active') === 'suspended') {
                $post['author_avatar'] = null;
            } else {
                $post['author_avatar'] = $authorInfo['avatar'];
            }
        } else {
            $post['author_name'] = 'Unknown User';
            $post['author_email'] = null;
            $post['author_avatar'] = null;
        }
        
        // Check if this post has been reposted (LinkedIn-style - show banner on original post)
        // Get all reposters for multiple name display
        $repostStmt = $pdo->prepare("
            SELECT u.display_name, u.id as reposted_by_id, r.created_at
            FROM reposts r
            LEFT JOIN users u ON r.reposted_by_user_id = u.id
            WHERE r.original_post_id = :post_id
            ORDER BY r.created_at DESC
            LIMIT 5  -- Limit to prevent too many names, but get more than 1
        ");
        $repostStmt->execute([':post_id' => $post['id']]);
        $reposters = $repostStmt->fetchAll(PDO::FETCH_ASSOC);
        
        if ($reposters && count($reposters) > 0) {
            $post['is_repost'] = true;
            $post['reposters'] = $reposters;
            $post['reposted_by_name'] = $reposters[0]['display_name']; // Keep for backward compatibility
            $post['reposted_by_id'] = $reposters[0]['reposted_by_id']; // Keep for backward compatibility
            $post['repost_created_at'] = $reposters[0]['created_at']; // Keep for backward compatibility
            $post['repost_count'] = count($reposters);
        } else {
            $post['is_repost'] = false;
            $post['reposters'] = [];
            $post['reposted_by_name'] = null;
            $post['reposted_by_id'] = null;
            $post['repost_created_at'] = null;
            $post['repost_count'] = 0;
        }
        
        // For profile page: Check if the profile user reposted this specific post
        if ($profileUserId) {
            $profileRepostStmt = $pdo->prepare("
                SELECT u.display_name, u.id as reposted_by_id, r.created_at
                FROM reposts r
                LEFT JOIN users u ON r.reposted_by_user_id = u.id
                WHERE r.original_post_id = :post_id AND r.reposted_by_user_id = :profile_user_id
                LIMIT 1
            ");
            $profileRepostStmt->execute([':post_id' => $post['id'], ':profile_user_id' => $profileUserId]);
            $profileRepostInfo = $profileRepostStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($profileRepostInfo) {
                // Always show repost banner if profile user reposted this post
                $post['is_repost'] = true;
                $post['reposted_by_name'] = $profileRepostInfo['display_name'];
                $post['reposted_by_id'] = $profileRepostInfo['reposted_by_id'];
                $post['repost_created_at'] = $profileRepostInfo['created_at'];
            }
        }
    }
}

/**
 * Get posts with real-time updates (NO randomization)
 */
function getPosts() {
    global $pdo;
    
	$lastFetched = isset($_GET['last_fetched']) ? (int)$_GET['last_fetched'] : 0;
	$authorId   = isset($_GET['authorId']) ? (int)$_GET['authorId'] : 0;
	
		try {
			// Check for NEW posts since last fetch
			if ($lastFetched > 0) {
				if ($authorId > 0) {
					// For profile page real-time updates: include reposted posts
					$stmt = $pdo->prepare("
						SELECT p.*, 
						       CASE WHEN p.author_id = :author_id THEN 'original' ELSE 'reposted' END as post_type,
						       r.created_at as repost_created_at
						FROM posts p
						LEFT JOIN reposts r ON p.id = r.original_post_id AND r.reposted_by_user_id = :reposted_by_user_id
						WHERE (p.created_at > :last_fetched AND p.author_id = :author_id) 
						   OR (r.created_at > :last_fetched AND r.reposted_by_user_id = :reposted_by_user_id)
						ORDER BY 
							CASE 
								WHEN p.author_id = :author_id THEN p.created_at 
								ELSE r.created_at 
							END DESC
					");
					$stmt->execute([
						':last_fetched' => $lastFetched, 
						':author_id' => $authorId,
						':reposted_by_user_id' => $authorId
					]);
				} else {
					$stmt = $pdo->prepare("SELECT * FROM posts WHERE created_at > :last_fetched ORDER BY created_at DESC");
					$stmt->execute([':last_fetched' => $lastFetched]);
				}
	            $newPosts = $stmt->fetchAll(PDO::FETCH_ASSOC);
	            
	            if (!empty($newPosts)) {
	                enrichPostsWithRepostData($newPosts, $authorId);
	                echo json_encode([
	                    'success'        => true,
	                    'posts'          => $newPosts,
	                    // Keep original response key expected by frontend (has_new_posts)
	                    'has_new_posts'  => true,
	                    // Also expose camelCase for future compatibility
	                    'hasNewPosts'    => true,
	                    'timestamp'      => time()
	                ]);
	                return;
	            }
	        }
        
		// Get ALL posts sorted by newest first (NO RANDOM)
		if ($authorId > 0) {
			// For profile page: Get both original posts AND posts the user has reposted (optimized)
			$stmt = $pdo->prepare("
				SELECT p.*, 
				       CASE WHEN p.author_id = :author_id1 THEN 'original' ELSE 'reposted' END as post_type,
				       r.created_at as repost_created_at
				FROM posts p
				LEFT JOIN reposts r ON p.id = r.original_post_id AND r.reposted_by_user_id = :reposted_by_user_id1
				WHERE p.author_id = :author_id2 OR r.reposted_by_user_id = :reposted_by_user_id2
				ORDER BY 
					CASE 
						WHEN p.author_id = :author_id3 THEN p.created_at 
						ELSE r.created_at 
					END DESC
				LIMIT 50
			");
			$stmt->execute([
				':author_id1' => $authorId, 
				':reposted_by_user_id1' => $authorId,
				':author_id2' => $authorId,
				':reposted_by_user_id2' => $authorId,
				':author_id3' => $authorId
			]);
		} else {
			$stmt = $pdo->query("SELECT * FROM posts ORDER BY created_at DESC LIMIT 100");
		}
		$posts = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
	        enrichPostsWithRepostData($posts, $authorId);
	        
	        echo json_encode([
	            'success'        => true,
	            'posts'          => $posts,
	            // Preserve original snake_case field used by Home.jsx
	            'has_new_posts'  => false,
	            // Provide camelCase alias (no frontend dependency yet)
	            'hasNewPosts'    => false,
	            'timestamp'      => time()
	        ]);
        
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode([
            'success' => false, 
            'message' => 'Failed to fetch posts', 
            'error' => $e->getMessage()
        ]);
    }
}

/**
 * Get single post by ID
 */
function getPost($id) {
    global $pdo;
    $stmt = $pdo->prepare("SELECT * FROM posts WHERE id = :id LIMIT 1");
    $stmt->execute([':id' => $id]);
    $post = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$post) {
        http_response_code(404);
        echo json_encode(['error' => 'Post not found']);
        return;
    }

    $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
    echo json_encode($post);
}

/**
 * Create a new post with optional images
 */
function createPost($postData, $files) {
    global $pdo;
    require_once __DIR__ . '/auth_jwt.php';
    $user = getUserFromJwt();

    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    // Handle image uploads
    $imagePaths = [];
    if (!empty($files['images']['name'])) {
        $uploadDir = __DIR__ . '/../public/uploads';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        
        $fileNames = is_array($files['images']['name']) ? $files['images']['name'] : [$files['images']['name']];
        $fileTmps = is_array($files['images']['tmp_name']) ? $files['images']['tmp_name'] : [$files['images']['tmp_name']];
        $fileErrors = is_array($files['images']['error']) ? $files['images']['error'] : [$files['images']['error']];
        
        foreach ($fileNames as $i => $name) {
            if ($fileErrors[$i] === 0) {
                $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
                $filename = uniqid('img_') . '.' . $ext;
                move_uploaded_file($fileTmps[$i], "$uploadDir/$filename");
                $imagePaths[] = '/uploads/' . $filename;
            }
        }
    }

    // Handle lost_found_type for Lost & Found category
    $lostFoundType = null;
    if (isset($postData['category']) && $postData['category'] === 'lost_found') {
        $lostFoundType = isset($postData['lost_found_type']) && in_array($postData['lost_found_type'], ['lost', 'found']) 
            ? $postData['lost_found_type'] 
            : 'lost'; // Default to 'lost' if not specified
    }

    $stmt = $pdo->prepare("
        INSERT INTO posts (title, description, category, location, images, author_id, author_name, status, created_at, lost_found_type)
        VALUES (:title, :description, :category, :location, :images, :author_id, :author_name, 'open', UNIX_TIMESTAMP(), :lost_found_type)
    ");
    $stmt->execute([
        ':title' => trim($postData['title'] ?? ''),
        ':description' => trim($postData['description'] ?? ''),
        ':category' => trim($postData['category'] ?? 'announcement'),
        ':location' => trim($postData['location'] ?? ''),
        ':images' => json_encode($imagePaths),
        ':author_id' => $user['id'],
        ':author_name' => $user['display_name'],
        ':lost_found_type' => $lostFoundType
    ]);

    http_response_code(201);
    echo json_encode(['success' => true, 'id' => $pdo->lastInsertId()]);
}

/**
 * Delete post (author or admin only)
 */
function deletePost($id) {
    global $pdo;
    require_once __DIR__ . '/auth_jwt.php';
    $user = getUserFromJwt();

    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $stmt = $pdo->prepare("SELECT author_id FROM posts WHERE id = :id");
    $stmt->execute([':id' => $id]);
    $post = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$post) {
        http_response_code(404);
        echo json_encode(['error' => 'Post not found']);
        return;
    }

    if ((int)$post['author_id'] !== (int)$user['id'] && !isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Forbidden']);
        return;
    }

    $pdo->prepare("DELETE FROM posts WHERE id = :id")->execute([':id' => $id]);
    echo json_encode(['success' => true]);
}

/**
 * Update a post (author or admin only)
 */
function updatePost($id, $data) {
    global $pdo;
    require_once __DIR__ . '/auth_jwt.php';
    $user = getUserFromJwt();

    if (!$user) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        return;
    }

    $stmt = $pdo->prepare("SELECT * FROM posts WHERE id = :id");
    $stmt->execute([':id' => $id]);
    $post = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$post) {
        http_response_code(404);
        echo json_encode(['error' => 'Post not found']);
        return;
    }

    if ((int)$post['author_id'] !== (int)$user['id'] && !isAdmin($user)) {
        http_response_code(403);
        echo json_encode(['error' => 'Forbidden']);
        return;
    }

    $fields = [];
    $params = [':id' => $id];
    $allowed = [
        'title' => 'title',
        'description' => 'description',
        'category' => 'category',
        'location' => 'location',
        'status' => 'status',
        'lost_found_type' => 'lost_found_type'
    ];

    foreach ($allowed as $key => $column) {
        if (array_key_exists($key, $data)) {
            $fields[] = "{$column} = :{$key}";
            $params[":{$key}"] = trim($data[$key]);
        }
    }

    if (empty($fields)) {
        echo json_encode(['success' => true, 'message' => 'No changes detected']);
        return;
    }

    $sql = "UPDATE posts SET " . implode(', ', $fields) . " WHERE id = :id";
    $pdo->prepare($sql)->execute($params);

    echo json_encode(['success' => true]);
}

/**
 * Get trending posts (highest engagement)
 */
function getTrendingPosts() {
    global $pdo;

    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 5;
    if ($limit <= 0) {
        $limit = 5;
    }
    $limit = min($limit, 10);

    try {
        $stmt = $pdo->prepare("
            SELECT p.id,
                   p.title,
                   p.description,
                   p.author_id,
                   p.author_name,
                   COALESCE(l.like_count, 0) AS likes_count,
                   COALESCE(c.comment_count, 0) AS comments_count,
                   p.images,
                   p.created_at
            FROM posts p
            LEFT JOIN (
                SELECT post_id, COUNT(*) AS like_count
                FROM likes
                GROUP BY post_id
            ) l ON l.post_id = p.id
            LEFT JOIN (
                SELECT post_id, COUNT(*) AS comment_count
                FROM comments
                GROUP BY post_id
            ) c ON c.post_id = p.id
            ORDER BY likes_count DESC, comments_count DESC, p.created_at DESC
            LIMIT :limit
        ");
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        $posts = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Enrich posts with author profile information including avatar
        enrichPostsWithRepostData($posts);

        echo json_encode([
            'success' => true,
            'posts' => $posts
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Failed to fetch trending posts',
            'error' => $e->getMessage()
        ]);
    }
}