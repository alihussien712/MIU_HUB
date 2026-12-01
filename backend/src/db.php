<?php
// backend/src/db.php – MySQL version (matches miu_hub.sql exactly)

require_once __DIR__ . '/env.php';

// Database configuration comes from backend/.env (see .env.example) - never hardcode credentials.
$dbHost = env('DB_HOST', '127.0.0.1');
$dbPort = env('DB_PORT', '3306');
$dbName = env('DB_NAME', 'miu_hub');
$dbUser = env('DB_USER');
$dbPass = env('DB_PASS', '');
$dbCharset = env('DB_CHARSET', 'utf8mb4');

if (!$dbUser) {
    error_log('DB_USER is not set. Create backend/.env (php backend/setup-env.php).');
    config_error('Server misconfigured', 'DB_USER is not set. Create backend/.env: run "php backend/setup-env.php --db-user=root --db-port=3306" or copy .env.example to .env.');
}

$dsn = "mysql:host=$dbHost;port=$dbPort;dbname=$dbName;charset=$dbCharset";

$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::MYSQL_ATTR_INIT_COMMAND => "SET time_zone = '+03:00'",
    PDO::ATTR_EMULATE_PREPARES => false
];

try {
    $pdo = new PDO($dsn, $dbUser, $dbPass, $options);
    // Set timezone for this connection
    $pdo->exec("SET time_zone = '+03:00'");
} catch (PDOException $e) {
    error_log("Database connection failed: " . $e->getMessage());
    config_error('Service unavailable', 'Database connection failed: ' . $e->getMessage() . ' (check DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASS in backend/.env, and that MySQL is running)');
}
date_default_timezone_set('Africa/Cairo');
// -----------------------------------------------------------------------------
// Keep the same init_db() logic, adapted for MySQL (no SQLite PRAGMAs)
// -----------------------------------------------------------------------------

function init_db(PDO $pdo)
{
    // Create tables if they don't exist — structure matches miu_hub.sql
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            display_name TEXT,
            password_hash TEXT,
            avatar TEXT,
            bio TEXT,
            major TEXT,
            year TEXT,
            campus TEXT,
            phone TEXT,
            location TEXT,
            role VARCHAR(50) DEFAULT 'user',
            reputation INT DEFAULT 0,
            last_seen TIMESTAMP NULL DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS posts (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title TEXT,
            description TEXT,
            category TEXT,
            location TEXT,
            images TEXT,
            author_id INT,
            author_name TEXT,
            status VARCHAR(50) DEFAULT 'open',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS follows (
            follower_id INT NOT NULL,
            followed_id INT NOT NULL,
            PRIMARY KEY (follower_id, followed_id),
            FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (followed_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            from_user INT,
            to_user INT,
            group_id INT DEFAULT NULL,
            content TEXT,
            is_read TINYINT(1) DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (from_user) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (to_user) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS refresh_tokens (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            token TEXT UNIQUE NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS password_resets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            token TEXT UNIQUE NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS comments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            post_id INT NOT NULL,
            user_id INT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS likes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            post_id INT NOT NULL,
            user_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (post_id, user_id),
            FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS tags (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name TEXT UNIQUE NOT NULL
        );

        CREATE TABLE IF NOT EXISTS post_tags (
            post_id INT NOT NULL,
            tag_id INT NOT NULL,
            PRIMARY KEY (post_id, tag_id),
            FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
            FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS reports (
            id INT AUTO_INCREMENT PRIMARY KEY,
            post_id INT NOT NULL,
            reporter_id INT NOT NULL,
            reason TEXT NOT NULL,
            status VARCHAR(50) DEFAULT 'pending',
            reviewed_by INT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
            FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            type TEXT NOT NULL,
            content TEXT NOT NULL,
            link TEXT,
            is_read TINYINT(1) DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS groups (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            avatar TEXT,
            creator_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS group_members (
            group_id INT NOT NULL,
            user_id INT NOT NULL,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (group_id, user_id),
            FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS message_reactions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            message_id INT NOT NULL,
            user_id INT NOT NULL,
            reaction VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (message_id, user_id, reaction),
            FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS typing_indicators (
            user_id INT NOT NULL,
            conversation_id VARCHAR(255) NOT NULL,
            is_typing TINYINT(1) DEFAULT 1,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, conversation_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS realtime_events (
            id INT AUTO_INCREMENT PRIMARY KEY,
            type VARCHAR(255) NOT NULL,
            payload JSON NOT NULL,
            target_user_id INT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX (target_user_id),
            INDEX (created_at)
        );

        CREATE TABLE IF NOT EXISTS realtime_connections (
            id VARCHAR(128) PRIMARY KEY,
            user_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        
        CREATE TABLE IF NOT EXISTS friend_requests (
            id INT AUTO_INCREMENT PRIMARY KEY,
            requester_id INT NOT NULL,
            recipient_id INT NOT NULL,
            status VARCHAR(50) DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS friendships (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_a INT NOT NULL,
            user_b INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_a) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (user_b) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS admin_shared_events (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description TEXT,
            event_date BIGINT NOT NULL,
            location VARCHAR(255),
            icon VARCHAR(50),
            created_by INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            expires_at TIMESTAMP NULL,
            is_expired TINYINT(1) DEFAULT 0,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
            INDEX idx_event_date (event_date),
            INDEX idx_expires_at (expires_at),
            INDEX idx_is_expired (is_expired)
        );
    ");

    // -------------------------------------------------------------------------
    // Column check logic (kept identical to original)
    // -------------------------------------------------------------------------
    try {
        $cols = $pdo->query("SHOW COLUMNS FROM users")->fetchAll(PDO::FETCH_ASSOC);
        $colNames = array_column($cols, 'Field');

        if (!in_array('role', $colNames)) {
            $pdo->exec("ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'user'");
        }
        if (!in_array('email_verified', $colNames)) {
            $pdo->exec("ALTER TABLE users ADD COLUMN email_verified TINYINT(1) DEFAULT 0");
        }
        if (!in_array('verification_token', $colNames)) {
            $pdo->exec("ALTER TABLE users ADD COLUMN verification_token TEXT DEFAULT NULL");
        }
        if (!in_array('is_online', $colNames)) {
            $pdo->exec("ALTER TABLE users ADD COLUMN is_online TINYINT(1) DEFAULT 0");
        }
        if (!in_array('phone', $colNames)) {
            $pdo->exec("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT NULL");
        }
        if (!in_array('location', $colNames)) {
            $pdo->exec("ALTER TABLE users ADD COLUMN location TEXT DEFAULT NULL");
        }

        $msgCols = $pdo->query("SHOW COLUMNS FROM messages")->fetchAll(PDO::FETCH_ASSOC);
        $msgColNames = array_column($msgCols, 'Field');

        if (!in_array('group_id', $msgColNames)) {
            $pdo->exec("ALTER TABLE messages ADD COLUMN group_id INT DEFAULT NULL");
        }
        if (!in_array('is_read', $msgColNames)) {
            $pdo->exec("ALTER TABLE messages ADD COLUMN is_read TINYINT(1) DEFAULT 0");
        }

        $postCols = $pdo->query("SHOW COLUMNS FROM posts")->fetchAll(PDO::FETCH_ASSOC);
        $postColNames = array_column($postCols, 'Field');

        if (!in_array('likes_count', $postColNames)) {
            $pdo->exec("ALTER TABLE posts ADD COLUMN likes_count INT DEFAULT 0");
        }
        if (!in_array('comments_count', $postColNames)) {
            $pdo->exec("ALTER TABLE posts ADD COLUMN comments_count INT DEFAULT 0");
        }
    } catch (Throwable $e) {
        // Silent catch (same as original)
    }
}

// Only run init_db once - check for a marker file
$initMarkerFile = __DIR__ . '/../data/.db_initialized';
if (!file_exists($initMarkerFile)) {
    init_db($pdo);
    // Create marker file
    @mkdir(dirname($initMarkerFile), 0755, true);
    @file_put_contents($initMarkerFile, date('Y-m-d H:i:s'));
}
