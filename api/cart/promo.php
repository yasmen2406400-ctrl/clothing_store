<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();
$code = strtoupper(trim((string)($body['code'] ?? '')));

try {
    $pdo   = Database::getConnection();
    $state = Auth::sessionState($pdo);
    $uid   = ($state['state'] === 'valid' && $state['user']) ? (int)$state['user']['id'] : null;

    Auth::startSession();
    if ($code === '') {
        unset($_SESSION['promo_code']);
        Response::json([
            'ok'   => true,
            'cart' => CartService::getCartSummary($pdo, $uid),
        ]);
    }

    // Compute current subtotal from live DB cart
    unset($_SESSION['promo_code']);
    $summary = CartService::getCartSummary($pdo, $uid);
    $eval    = CartService::evaluatePromo($pdo, $code, (float)$summary['subtotal']);
    if (!$eval['ok']) {
        Response::json([
            'ok'    => false,
            'error' => $eval['error'],
            'cart'  => $summary,
        ], 422);
    }

    $_SESSION['promo_code'] = $eval['code'];
    Response::json([
        'ok'    => true,
        'label' => $eval['label'],
        'cart'  => CartService::getCartSummary($pdo, $uid),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not apply promo code.'], 500);
}
