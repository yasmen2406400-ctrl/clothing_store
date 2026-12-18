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

try {
    $pdo   = Database::getConnection();
    $state = Auth::sessionState($pdo);
    $uid   = ($state['state'] === 'valid' && $state['user']) ? (int)$state['user']['id'] : null;

    if ($uid !== null) {
        $del = $pdo->prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?');
        $del->execute([(int)$lineId, $uid]);
    } else {
        Auth::startSession();
        $guest = $_SESSION['guest_cart'] ?? [];
        if ($idx !== null && isset($guest[$idx])) {
            array_splice($guest, $idx, 1);
            $_SESSION['guest_cart'] = array_values($guest);
        }
    }

    Response::json([
        'ok'   => true,
        'cart' => CartService::getCartSummary($pdo, $uid),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not remove item from cart.'], 500);
}
