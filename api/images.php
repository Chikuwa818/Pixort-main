<?php
require_once 'db.php';

header('Content-Type: application/json');

function jsonResponse($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);

if ($method === 'GET') {
    try {
        $id = isset($_GET['id']) ? intval($_GET['id']) : null;
        if ($id) {
            $stmt = $pdo->prepare("SELECT * FROM images WHERE id = ?");
            $stmt->execute([$id]);
            $image = $stmt->fetch();
            if (!$image) jsonResponse(['error' => 'Image not found'], 404);

            $tagStmt = $pdo->prepare("SELECT t.name FROM tags t JOIN image_tags it ON t.id = it.tag_id WHERE it.image_id = ?");
            $tagStmt->execute([$id]);
            $tags = $tagStmt->fetchAll(PDO::FETCH_COLUMN);

            $response = formatImageResponse($image, $tags);
            jsonResponse($response);
        } else {
            $stmt = $pdo->query("SELECT * FROM images ORDER BY created_at DESC");
            $images = $stmt->fetchAll();
            $result = [];
            foreach ($images as $img) {
                $tagStmt = $pdo->prepare("SELECT t.name FROM tags t JOIN image_tags it ON t.id = it.tag_id WHERE it.image_id = ?");
                $tagStmt->execute([$img['id']]);
                $tags = $tagStmt->fetchAll(PDO::FETCH_COLUMN);
                $result[] = formatImageResponse($img, $tags);
            }
            jsonResponse($result);
        }
    } catch (PDOException $e) {
        jsonResponse(['error' => $e->getMessage()], 500);
    }
} elseif ($method === 'POST') {
    if (!$input || !is_array($input)) jsonResponse(['error' => 'Invalid input'], 400);

    $uploadedCount = 0;
    $errors = [];
    $uploadDir = '../uploads/';
    if (!is_dir($uploadDir)) mkdir($uploadDir, 0777, true);

    try {
        $pdo->beginTransaction();
        foreach ($input as $index => $item) {
            if (empty($item['img']) || empty($item['title'])) {
                $errors[] = "Item $index: Missing data"; continue;
            }

            // --- STRICT FILE VALIDATION ---
            $data = $item['img'];
            // Remove header if present
            if (preg_match('/^data:image\/(\w+);base64,/', $data, $type)) {
                $data = substr($data, strpos($data, ',') + 1);
            }
            $decoded = base64_decode($data);
            if ($decoded === false) { $errors[] = "Item $index: Decode failed"; continue; }

            // Validate MIME Type using FileInfo
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mimeType = $finfo->buffer($decoded);
            
            $allowedMimes = [
                'image/jpeg' => 'jpg',
                'image/png'  => 'png',
                'image/gif'  => 'gif',
                'image/webp' => 'webp'
            ];

            if (!array_key_exists($mimeType, $allowedMimes)) {
                $errors[] = "Item $index: Invalid file type ($mimeType). Allowed: JPG, PNG, GIF, WEBP."; 
                continue;
            }
            $extension = $allowedMimes[$mimeType];

            // Save File
            $newFilename = uniqid('img_', true) . '.' . $extension;
            $publicPath = 'uploads/' . $newFilename;
            if (file_put_contents($uploadDir . $newFilename, $decoded) === false) {
                $errors[] = "Item $index: Write failed"; continue;
            }

            // DB Insert
            $stmt = $pdo->prepare("INSERT INTO images (title, category, type, size, description, book, status, status_label, file_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $item['title'], $item['category'], strtoupper($extension), $item['size'], 
                $item['desc'] ?? '', $item['book'], $item['status'], $item['statusLabel'], $publicPath
            ]);
            $imageId = $pdo->lastInsertId();

            // Tags
            if (!empty($item['tags']) && is_array($item['tags'])) {
                foreach ($item['tags'] as $tagName) {
                    $tagName = trim($tagName);
                    if (!$tagName) continue;
                    $tagStmt = $pdo->prepare("SELECT id FROM tags WHERE name = ?");
                    $tagStmt->execute([$tagName]);
                    $tagId = $tagStmt->fetchColumn();
                    if (!$tagId) {
                        $pdo->prepare("INSERT INTO tags (name) VALUES (?)")->execute([$tagName]);
                        $tagId = $pdo->lastInsertId();
                    }
                    $pdo->prepare("INSERT INTO image_tags (image_id, tag_id) VALUES (?, ?)")->execute([$imageId, $tagId]);
                }
            }
            $uploadedCount++;
        }
        
        if ($uploadedCount > 0) { $pdo->commit(); jsonResponse(['success'=>true, 'count'=>$uploadedCount, 'errors'=>$errors]); }
        else { $pdo->rollBack(); jsonResponse(['error'=>'No valid uploads', 'details'=>$errors], 500); }

    } catch (Exception $e) {
        $pdo->rollBack(); jsonResponse(['error'=>$e->getMessage()], 500);
    }

} elseif ($method === 'PUT') {
    if (!$input || !isset($input['id'])) jsonResponse(['error' => 'Missing ID'], 400);
    try {
        $pdo->beginTransaction();
        $pdo->prepare("UPDATE images SET title=?, category=?, description=?, book=?, status=?, status_label=? WHERE id=?")
            ->execute([$input['title'], $input['category'], $input['desc'], $input['book'], $input['status'], $input['statusLabel'], $input['id']]);
        
        $pdo->prepare("DELETE FROM image_tags WHERE image_id = ?")->execute([$input['id']]);
        if (!empty($input['tags'])) {
            // ... (Same tag logic as POST) ...
             foreach ($input['tags'] as $tagName) {
                $tagName = trim($tagName);
                if (!$tagName) continue;
                $tagStmt = $pdo->prepare("SELECT id FROM tags WHERE name = ?");
                $tagStmt->execute([$tagName]);
                $tagId = $tagStmt->fetchColumn();
                if (!$tagId) {
                    $pdo->prepare("INSERT INTO tags (name) VALUES (?)")->execute([$tagName]);
                    $tagId = $pdo->lastInsertId();
                }
                $pdo->prepare("INSERT INTO image_tags (image_id, tag_id) VALUES (?, ?)")->execute([$input['id'], $tagId]);
            }
        }
        $pdo->commit(); jsonResponse(['success' => true]);
    } catch (Exception $e) {
        $pdo->rollBack(); jsonResponse(['error' => $e->getMessage()], 500);
    }
} elseif ($method === 'DELETE') {
    $id = intval($_GET['id'] ?? 0);
    if (!$id) jsonResponse(['error' => 'Missing ID'], 400);
    try {
        $stmt = $pdo->prepare("SELECT file_path FROM images WHERE id = ?");
        $stmt->execute([$id]);
        $path = $stmt->fetchColumn();
        $pdo->prepare("DELETE FROM images WHERE id = ?")->execute([$id]);
        if ($path && file_exists("../" . $path)) unlink("../" . $path);
        jsonResponse(['success' => true]);
    } catch (Exception $e) { jsonResponse(['error' => $e->getMessage()], 500); }
}

function formatImageResponse($img, $tags) {
    // Helper to format consistent JSON structure
    $res = [
        'id' => $img['id'],
        'title' => htmlspecialchars($img['title']), // XSS Prevention (though JS should also handle)
        'category' => htmlspecialchars($img['category']),
        'type' => $img['type'],
        'size' => $img['size'],
        'desc' => htmlspecialchars($img['description']),
        'book' => htmlspecialchars($img['book']),
        'status' => $img['status'],
        'statusLabel' => $img['status_label'],
        'bg' => 'bg-slate-100 text-slate-600',
        'tags' => array_map('htmlspecialchars', $tags),
        'img' => $img['file_path'],
        'created_at' => $img['created_at']
    ];
    if ($img['status'] === 'owned') $res['bg'] = 'bg-blue-100 text-blue-800';
    elseif ($img['status'] === 'limited') $res['bg'] = 'bg-orange-100 text-orange-800';
    elseif ($img['status'] === 'royalty_free') $res['bg'] = 'bg-green-100 text-green-800';
    return $res;
}
?>
