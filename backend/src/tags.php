<?php
// Tags system
global $pdo;
require_once __DIR__ . '/auth_jwt.php';
require_once __DIR__ . '/db.php';

/**
 * Get all tags
 */
function getAllTags() {
    global $pdo;
    
    $stmt = $pdo->query("SELECT * FROM tags ORDER BY name ASC");
    $tags = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    header('Content-Type: application/json');
    echo json_encode($tags);
}

/**
 * Create or get tag
 */
function createOrGetTag($name) {
    global $pdo;
    
    $name = strtolower(trim($name));
    
    $stmt = $pdo->prepare("SELECT id FROM tags WHERE name = :name");
    $stmt->execute([':name' => $name]);
    $tag = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($tag) {
        return $tag['id'];
    }
    
    $pdo->prepare("INSERT INTO tags (name) VALUES (:name)")->execute([':name' => $name]);
    return $pdo->lastInsertId();
}

/**
 * Add tags to post
 */
function addTagsToPost($postId, $tags) {
    global $pdo;
    
    if (!is_array($tags)) return;
    
    foreach ($tags as $tagName) {
        $tagId = createOrGetTag($tagName);
        try {
            $pdo->prepare("INSERT INTO post_tags (post_id, tag_id) VALUES (:post_id, :tag_id)")
                ->execute([':post_id' => $postId, ':tag_id' => $tagId]);
        } catch (PDOException $e) {
            // Ignore duplicates
        }
    }
}

/**
 * Get tags for a post
 */
function getPostTags($postId) {
    global $pdo;
    
    $stmt = $pdo->prepare("
        SELECT t.*
        FROM tags t
        INNER JOIN post_tags pt ON t.id = pt.tag_id
        WHERE pt.post_id = :post_id
    ");
    $stmt->execute([':post_id' => $postId]);
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Search posts by tag
 */
function searchPostsByTag($tagName) {
    global $pdo;
    
    $stmt = $pdo->prepare("
        SELECT DISTINCT p.*
        FROM posts p
        INNER JOIN post_tags pt ON p.id = pt.post_id
        INNER JOIN tags t ON pt.tag_id = t.id
        WHERE t.name = :tag_name
        ORDER BY p.created_at DESC
    ");
    $stmt->execute([':tag_name' => strtolower(trim($tagName))]);
	    $posts = $stmt->fetchAll(PDO::FETCH_ASSOC);
	    
	    // Preload tags for all posts in a single query to avoid N+1 queries
	    $tagsByPost = [];
	    if (!empty($posts)) {
	        $postIds = array_column($posts, 'id');
	        $placeholders = implode(',', array_fill(0, count($postIds), '?'));
	
	        $tagsStmt = $pdo->prepare("
	            SELECT pt.post_id, t.*
	            FROM post_tags pt
	            INNER JOIN tags t ON pt.tag_id = t.id
	            WHERE pt.post_id IN ($placeholders)
	        ");
	        $tagsStmt->execute($postIds);
	        $allTags = $tagsStmt->fetchAll(PDO::FETCH_ASSOC);
	
	        foreach ($allTags as $row) {
	            $postId = $row['post_id'];
	            unset($row['post_id']); // keep tag shape consistent with getPostTags
	            if (!isset($tagsByPost[$postId])) {
	                $tagsByPost[$postId] = [];
	            }
	            $tagsByPost[$postId][] = $row;
	        }
	    }
	    
	    foreach ($posts as &$post) {
	        $post['images'] = $post['images'] ? json_decode($post['images'], true) : [];
	        $postId = $post['id'];
	        $post['tags'] = $tagsByPost[$postId] ?? [];
	    }
    
    header('Content-Type: application/json');
    echo json_encode($posts);
}
