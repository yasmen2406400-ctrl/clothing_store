<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$pid   = (int)($body['pid'] ?? 0);
$color = trim((string)($body['color'] ?? ''));
$size  = trim((string)($body['size'] ?? ''));
$qty   = (int)($body['qty'] ?? 1);

if ($pid <= 0) {
    Response::json(['ok' => false, 'error' => 'Invalid product.'], 422);
}

try {
    $pdo   = Database::getConnection();
    $state = Auth::sessionState($pdo);
    $uid   = ($state['state'] === 'valid' && $state['user']) ? (int)$state['user']['id'] : null;

    $res = CartService::addItem($pdo, $uid, $pid, $color, $size, $qty);
    if (!$res['ok']) {
        Response::json($res, 422);
    }

    Response::json([
        'ok'   => true,
        'cart' => CartService::getCartSummary($pdo, $uid),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not add item to cart.'], 500);
}
