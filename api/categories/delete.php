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
    Response::json(['ok' => false, 'error' => 'Invalid category ID.'], 422);
}

try {
    $pdo = Database::getConnection();
    Auth::requireAdmin($pdo);

    $pdo->beginTransaction();

    $chk = $pdo->prepare('SELECT id, name FROM categories WHERE id = ? LIMIT 1 FOR UPDATE');
    $chk->execute([$id]);
    $cat = $chk->fetch();
    if (!$cat) {
        $pdo->rollBack();
        Response::json(['ok' => false, 'error' => 'Category not found.'], 404);
    }

    $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM products WHERE category_id = ?');
    $cntStmt->execute([$id]);
    $productCount = (int)$cntStmt->fetchColumn();
    if ($productCount > 0) {
        $pdo->rollBack();
        Response::json([
            'ok'    => false,
            'error' => "Cannot delete “{$cat['name']}” because it has {$productCount} product" . ($productCount === 1 ? '' : 's') . '. Move or delete those products first.',
        ], 409);
    }

    $del = $pdo->prepare('DELETE FROM categories WHERE id = ?');
    $del->execute([$id]);

    $pdo->commit();
    Response::json([
        'ok'         => true,
        'id'         => $id,
        'categories' => Catalog::listCategories($pdo),
    ]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not delete category from the database.'], 500);
}
