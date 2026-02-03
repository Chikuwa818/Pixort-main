<?php
// Database Configuration

//localhost
$host = 'localhost';
$dbname = 'pixort_db';
$username = 'root';
$password = ''; // Default XAMPP password is empty

//sakura

// $host = 'mysql3112.db.sakura.ne.jp';
// $dbname = 'chikuwa818_pixort';
// $username = 'chikuwa818_pixort';
// $password = 'Masayoshi818';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password);
    // Enable error reporting
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    // Return JSON error if connection fails, so frontend can handle it
    header('Content-Type: application/json');
    http_response_code(500);
    echo json_encode(['error' => 'Database connection failed: ' . $e->getMessage()]);
    exit;
}
?>
