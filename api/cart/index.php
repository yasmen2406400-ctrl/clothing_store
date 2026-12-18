<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo   = Database::getConnection();
    $state = Auth::sessionState($pdo);
    $uid   = ($state['state'] === 'valid' && $state['user']) ? (int)$state['user']['id'] : null;

    $cart = CartService::getCartSummary($pdo, $uid);
    Response::json(['ok' => true, 'cart' => $cart]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Failed to load shopping cart.'], 500);
}
