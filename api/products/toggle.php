<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Catalog;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();
$id   = (int)($body['id'] ?? 0);

if ($id <= 0) {
    Response::json(['ok' => false, 'error' => 'Invalid product ID.'], 422);
}

try {
    $pdo = Database::getConnection();
    Auth::requireAdmin($pdo);

    $stmt = $pdo->prepare('SELECT is_active FROM products WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        Response::json(['ok' => false, 'error' => 'Product not found.'], 404);
    }

    $next = array_key_exists('active', $body)
        ? (!empty($body['active']) ? 1 : 0)
        : ((int)$row['is_active'] === 1 ? 0 : 1);

    $upd = $pdo->prepare('UPDATE products SET is_active = ? WHERE id = ?');
    $upd->execute([$next, $id]);

    Response::json([
        'ok'      => true,
        'product' => Catalog::getProductById($pdo, $id),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not update product status.'], 500);
}
