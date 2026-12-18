<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\OrderService;
use Thread\Core\Response;

Response::requireMethod('GET');
$id     = (int)($_GET['id'] ?? 0);
$verify = trim((string)($_GET['verify'] ?? ''));

if ($id <= 0 || $verify === '') {
    Response::json(['ok' => false, 'error' => 'Order number and email or phone are required.'], 422);
}

try {
    $pdo   = Database::getConnection();
    $order = OrderService::getById($pdo, $id, null);

    if (!$order) {
        Response::json([
            'ok'    => false,
            'error' => "We couldn't find order #{$id}. Please check the number and try again.",
        ], 404);
    }

    $matchesEmail = strcasecmp($order['email'], $verify) === 0;
    $cleanVerify  = Auth::normalizePhone(strtolower($verify));
    $orderPhone   = Auth::normalizePhone((string)($order['address']['phone'] ?? ''));
    $matchesPhone = strlen($cleanVerify) >= 6 && $orderPhone !== '' && (
        $orderPhone === $cleanVerify
        || str_ends_with($orderPhone, $cleanVerify)
        || str_ends_with($cleanVerify, $orderPhone)
    );

    if (!$matchesEmail && !$matchesPhone) {
        Response::json([
            'ok'    => false,
            'error' => "The email or phone number doesn't match our records for order #{$id}. Please check and try again.",
        ], 403);
    }

    Response::json(['ok' => true, 'order' => $order]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Unable to look up order right now.'], 500);
}
