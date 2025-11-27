<?php
global $pdo;
require_once __DIR__ . '/db.php';

/**
 * Get posts with real-time updates (NO randomization)
 */
function getPosts() {
    global $pdo;
    
    $lastFetched = isset($_GET['last_fetched']) ? (int)$_GET['last_fetched'] : 0;
    
    try {
        // Check for NEW posts since last fetch
        if ($lastFetched > 0) {
            $stmt = $pdo->prepare("SELECT * FROM posts WHERE created_at > :last_fetched ORDER BY created_at DESC");
            $stmt->execute([':last_fetched' => $lastFetched]);
            $newPosts = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            if (!empty($newPosts)) {
                foreach ($newPosts as &$post) {
                    $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
                }
                echo json_encode([
                    'success' => true, 
                    'posts' => $newPosts, 
                    'hasNewPosts' => true, 
                    'timestamp' => time()
                ]);
                return;
            }
        }
        
        // Get ALL posts sorted by newest first (NO RANDOM)
        $stmt = $pdo->query("SELECT * FROM posts ORDER BY created_at DESC LIMIT 100");
        $posts = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        foreach ($posts as &$post) {
            $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
        }
        
        echo json_encode([
            'success' => true, 
            'posts' => $posts, 
            'hasNewPosts' => false, 
            'timestamp' => time()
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

    $stmt = $pdo->prepare("
        INSERT INTO posts (title, description, category, location, images, author_id, author_name, status, created_at)
        VALUES (:title, :description, :category, :location, :images, :author_id, :author_name, 'open', UNIX_TIMESTAMP())
    ");
    $stmt->execute([
        ':title' => trim($postData['title'] ?? ''),
        ':description' => trim($postData['description'] ?? ''),
        ':category' => trim($postData['category'] ?? 'announcement'),
        ':location' => trim($postData['location'] ?? ''),
        ':images' => json_encode($imagePaths),
        ':author_id' => $user['id'],
        ':author_name' => $user['display_name']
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

        foreach ($posts as &$post) {
            $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
        }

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