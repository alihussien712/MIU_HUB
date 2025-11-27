<?php
// Test search functionality
require_once __DIR__ . '/src/db.php';
require_once __DIR__ . '/src/search.php';

global $pdo;

echo "=== Testing User Search ===" . PHP_EOL;

// First check if users table exists and has data
try {
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM users");
    $count = $stmt->fetch()['count'];
    echo "Total users in database: $count" . PHP_EOL;
    
    if ($count > 0) {
        // Show first few users
        $stmt = $pdo->query("SELECT id, display_name, email FROM users LIMIT 5");
        $users = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo "Sample users:" . PHP_EOL;
        foreach ($users as $user) {
            echo "- ID: {$user['id']}, Name: {$user['display_name']}, Email: {$user['email']}" . PHP_EOL;
        }
    }
} catch (Exception $e) {
    echo "Error checking users table: " . $e->getMessage() . PHP_EOL;
}

echo PHP_EOL . "=== Testing search function ===" . PHP_EOL;

// Test the search function directly
ob_start();
searchUsers("test");
$output = ob_get_clean();

echo "Search results for 'test':" . PHP_EOL;
echo $output . PHP_EOL;

// Test with a common name if there are users
if ($count > 0) {
    ob_start();
    searchUsers("a"); // Search for letter 'a' which should match many names
    $output = ob_get_clean();
    
    echo "Search results for 'a':" . PHP_EOL;
    echo $output . PHP_EOL;
}
?>
