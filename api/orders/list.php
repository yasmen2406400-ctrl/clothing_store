<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\OrderService;
use Thread\Core\Response;

Response::requireMethod('GET');
$scope = strtolower(trim((string)($_GET['scope'] ?? 'mine')));

try {
    $pdo  = Database::getConnection();
    $user = Auth::requireUser($pdo);

    if ($scope === 'all') {
        if ($user['role'] !== 'admin') {
            Response::json(['ok' => false, 'error' => 'Administrator access required.'], 403);
        }
        $rows = $pdo->query(
            'SELECT o.*, u.name AS customer_name
             FROM orders o
             LEFT JOIN users u ON u.id = o.user_id
             ORDER BY o.id DESC'
        )->fetchAll();
    } else {
        $stmt = $pdo->prepare(
            'SELECT o.*, u.name AS customer_name
             FROM orders o
             LEFT JOIN users u ON u.id = o.user_id
             WHERE o.user_id = ?
             ORDER BY o.id DESC'
        );
        $stmt->execute([(int)$user['id']]);
        $rows = $stmt->fetchAll();
    }

    Response::json([
        'ok'     => true,
        'orders' => OrderService::hydrateOrders($pdo, $rows),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Failed to load orders.'], 500);
}
