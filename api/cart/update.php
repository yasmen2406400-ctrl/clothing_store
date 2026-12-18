<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$lineId = isset($body['id']) ? (int)$body['id'] : null;
$idx    = isset($body['idx']) ? (int)$body['idx'] : null;
$qty    = max(1, (int)($body['qty'] ?? 1));

try {
    $pdo   = Database::getConnection();
    $state = Auth::sessionState($pdo);
    $uid   = ($state['state'] === 'valid' && $state['user']) ? (int)$state['user']['id'] : null;

    if ($uid !== null) {
        $stmt = $pdo->prepare(
            'SELECT ci.id, ci.product_id, pc.name AS color, ci.size_label
             FROM cart_items ci
             INNER JOIN product_colors pc ON pc.id = ci.product_color_id
             WHERE ci.user_id = ? AND ci.id = ?
             LIMIT 1'
        );
        $stmt->execute([$uid, (int)$lineId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::json(['ok' => false, 'error' => 'Cart item not found.'], 404);
        }
        $v = CartService::validateLine($pdo, (int)$row['product_id'], (string)$row['color'], (string)$row['size_label'], $qty);
        if (!$v['ok']) {
            Response::json(['ok' => false, 'error' => $v['error'], 'cart' => CartService::getCartSummary($pdo, $uid)], 422);
        }
        $upd = $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?');
        $upd->execute([$qty, (int)$row['id'], $uid]);
    } else {
        Auth::startSession();
        $guest = $_SESSION['guest_cart'] ?? [];
        if ($idx === null || !isset($guest[$idx])) {
            Response::json(['ok' => false, 'error' => 'Cart item not found.'], 404);
        }
        $g = $guest[$idx];
        $v = CartService::validateLine($pdo, (int)$g['pid'], (string)$g['color'], (string)$g['size'], $qty);
        if (!$v['ok']) {
            Response::json(['ok' => false, 'error' => $v['error'], 'cart' => CartService::getCartSummary($pdo, null)], 422);
        }
        $guest[$idx]['qty']     = $qty;
        $_SESSION['guest_cart'] = array_values($guest);
    }

    Response::json([
        'ok'   => true,
        'cart' => CartService::getCartSummary($pdo, $uid),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not update cart quantity.'], 500);
}
