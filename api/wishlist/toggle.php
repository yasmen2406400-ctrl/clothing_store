<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();
$pid  = (int)($body['pid'] ?? 0);

if ($pid <= 0) {
    Response::json(['ok' => false, 'error' => 'Invalid product ID.'], 422);
}

try {
    $pdo  = Database::getConnection();
    $user = Auth::requireUser($pdo, 'Please log in to use your wishlist.');
    $uid  = (int)$user['id'];

    $pChk = $pdo->prepare('SELECT id FROM products WHERE id = ? LIMIT 1');
    $pChk->execute([$pid]);
    if (!$pChk->fetch()) {
        Response::json(['ok' => false, 'error' => 'Product not found.'], 404);
    }

    $chk = $pdo->prepare('SELECT 1 FROM wishlist_items WHERE user_id = ? AND product_id = ? LIMIT 1');
    $chk->execute([$uid, $pid]);
    if ($chk->fetch()) {
        $del = $pdo->prepare('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?');
        $del->execute([$uid, $pid]);
        $on = false;
    } else {
        $ins = $pdo->prepare('INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)');
        $ins->execute([$uid, $pid]);
        $on = true;
    }

    $stmt = $pdo->prepare('SELECT product_id FROM wishlist_items WHERE user_id = ? ORDER BY created_at DESC');
    $stmt->execute([$uid]);
    $ids = array_map(static fn($r): int => (int)$r['product_id'], $stmt->fetchAll());

    Response::json(['ok' => true, 'on' => $on, 'ids' => $ids]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not update wishlist.'], 500);
}
