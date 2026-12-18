<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo   = Database::getConnection();
    $state = Auth::sessionState($pdo);
    if ($state['state'] !== 'valid' || $state['user'] === null) {
        Response::json(['ok' => true, 'ids' => []]);
    }

    $stmt = $pdo->prepare('SELECT product_id FROM wishlist_items WHERE user_id = ? ORDER BY created_at DESC');
    $stmt->execute([(int)$state['user']['id']]);
    $ids = array_map(static fn($r): int => (int)$r['product_id'], $stmt->fetchAll());

    Response::json(['ok' => true, 'ids' => $ids]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Failed to load wishlist.'], 500);
}
