<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\OrderService;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$orderId    = (int)($body['id'] ?? 0);
$newStatus  = trim((string)($body['status'] ?? ''));
$carrier    = trim((string)($body['carrier'] ?? ''));
$trackingNo = trim((string)($body['trackingNo'] ?? ''));
$note       = trim((string)($body['note'] ?? ''));

if ($orderId <= 0 || $newStatus === '') {
    Response::json(['ok' => false, 'error' => 'Order ID and status are required.'], 422);
}
if (mb_strlen($carrier) > 80 || mb_strlen($trackingNo) > 80 || mb_strlen($note) > 255) {
    Response::json(['ok' => false, 'error' => 'Carrier, tracking number, or note exceeds the allowed length.'], 422);
}

try {
    $pdo = Database::getConnection();
    Auth::requireAdmin($pdo);

    $pdo->beginTransaction();

    $lockStmt = $pdo->prepare('SELECT id, status, carrier, tracking_no FROM orders WHERE id = ? LIMIT 1 FOR UPDATE');
    $lockStmt->execute([$orderId]);
    $row = $lockStmt->fetch();

    if (!$row) {
        $pdo->rollBack();
        Response::json(['ok' => false, 'error' => 'Order not found.'], 404);
    }

    $current = (string)$row['status'];
    $allowed = OrderService::nextStatuses($current);
    if (!in_array($newStatus, $allowed, true)) {
        $pdo->rollBack();
        Response::json([
            'ok'    => false,
            'error' => "An order that is “{$current}” cannot move to “{$newStatus}”.",
        ], 422);
    }

    if ($newStatus === 'Shipped' && ($carrier === '' || $trackingNo === '')) {
        $pdo->rollBack();
        Response::json([
            'ok'    => false,
            'error' => 'Enter the carrier and tracking number before marking as shipped.',
        ], 422);
    }

    $finalCarrier = $carrier !== '' ? $carrier : $row['carrier'];
    $finalTrk     = $trackingNo !== '' ? $trackingNo : $row['tracking_no'];

    $upd = $pdo->prepare('UPDATE orders SET status = ?, carrier = ?, tracking_no = ? WHERE id = ?');
    $upd->execute([$newStatus, $finalCarrier, $finalTrk, $orderId]);

    $hist = $pdo->prepare('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)');
    $hist->execute([$orderId, $newStatus, $note !== '' ? $note : null]);

    if ($newStatus === 'Cancelled') {
        $itemsStmt = $pdo->prepare(
            'SELECT product_id, size_label, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL'
        );
        $itemsStmt->execute([$orderId]);
        $restock = $pdo->prepare(
            'UPDATE product_sizes SET stock = stock + ? WHERE product_id = ? AND size_label = ?'
        );
        foreach ($itemsStmt->fetchAll() as $it) {
            $restock->execute([(int)$it['quantity'], (int)$it['product_id'], (string)$it['size_label']]);
        }
    }

    $pdo->commit();

    Response::json([
        'ok'    => true,
        'order' => OrderService::getById($pdo, $orderId, null),
    ]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Failed to update order status.'], 500);
}
