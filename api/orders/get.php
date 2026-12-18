<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\OrderService;
use Thread\Core\Response;

Response::requireMethod('GET');
$id = (int)($_GET['id'] ?? 0);
if ($id <= 0) {
    Response::json(['ok' => false, 'error' => 'Invalid order ID.'], 422);
}

try {
    $pdo     = Database::getConnection();
    $user    = Auth::requireUser($pdo);
    $ownerId = ($user['role'] === 'admin') ? null : (int)$user['id'];
    $order   = OrderService::getById($pdo, $id, $ownerId);

    if (!$order) {
        Response::json(['ok' => false, 'error' => 'Order not found.'], 404);
    }

    Response::json(['ok' => true, 'order' => $order]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Failed to load order details.'], 500);
}
