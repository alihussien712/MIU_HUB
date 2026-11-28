<?php
// Image serving script with proper CORS headers
declare(strict_types=1);

// Set CORS headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Origin, X-Requested-With, Content-Type, Accept, Authorization");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}

// Get the image path from the query parameter
$imagePath = $_GET['file'] ?? '';

// Security: Only allow images from uploads directory
$uploadsDir = __DIR__ . '/uploads/';
$fullPath = realpath($uploadsDir . $imagePath);

// Validate the path is within uploads directory
if (!$fullPath || !str_starts_with($fullPath, realpath($uploadsDir))) {
    http_response_code(403);
    exit('Access denied');
}

// Check if file exists
if (!file_exists($fullPath)) {
    http_response_code(404);
    exit('Image not found');
}

// Get file info
$imageInfo = getimagesize($fullPath);
if (!$imageInfo) {
    http_response_code(400);
    exit('Invalid image file');
}

// Set proper content type
header('Content-Type: ' . $imageInfo['mime']);
header('Content-Length: ' . filesize($fullPath));
header('Cache-Control: public, max-age=31536000'); // Cache for 1 year

// Output the image
readfile($fullPath);
exit;
