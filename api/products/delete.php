<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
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

    $pdo->beginTransaction();

    $chk = $pdo->prepare('SELECT id FROM products WHERE id = ? LIMIT 1 FOR UPDATE');
    $chk->execute([$id]);
    if (!$chk->fetch()) {
        $pdo->rollBack();
        Response::json(['ok' => false, 'error' => 'Product not found.'], 404);
    }

    $ordStmt = $pdo->prepare('SELECT COUNT(*) FROM order_items WHERE product_id = ?');
    $ordStmt->execute([$id]);
    $preservedOrders = (int)$ordStmt->fetchColumn();

    // order_items.product_id uses ON DELETE SET NULL, keeping order history snapshots intact
    $del = $pdo->prepare('DELETE FROM products WHERE id = ?');
    $del->execute([$id]);

    $pdo->commit();
    Response::json(['ok' => true, 'id' => $id, 'preservedOrders' => $preservedOrders]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not delete product from database.'], 500);
}
