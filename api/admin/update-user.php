<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();
$id   = (int)($body['id'] ?? 0);

if ($id <= 0) {
    Response::json(['ok' => false, 'error' => 'Invalid user ID.'], 422);
}

try {
    $pdo   = Database::getConnection();
    $admin = Auth::requireAdmin($pdo);

    $stmt = $pdo->prepare('SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        Response::json(['ok' => false, 'error' => 'Customer not found.'], 404);
    }

    $name   = array_key_exists('name', $body) ? trim((string)$body['name']) : (string)$row['name'];
    $phone  = array_key_exists('phone', $body) ? Auth::normalizePhone((string)$body['phone']) : (string)$row['phone'];
    $status = array_key_exists('status', $body) ? trim((string)$body['status']) : (string)$row['status'];

    if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
        Response::json(['ok' => false, 'error' => 'Enter a valid name (2–120 characters).'], 422);
    }
    if (!Auth::isValidPhone($phone)) {
        Response::json(['ok' => false, 'error' => 'Enter a valid mobile number.'], 422);
    }
    if (!in_array($status, ['active', 'restricted'], true)) {
        Response::json(['ok' => false, 'error' => 'Invalid account status.'], 422);
    }
    if ($id === (int)$admin['id'] && $status === 'restricted') {
        Response::json(['ok' => false, 'error' => 'You cannot restrict your own admin account.'], 422);
    }

    $upd = $pdo->prepare('UPDATE users SET name = ?, phone = ?, status = ? WHERE id = ?');
    $upd->execute([$name, $phone, $status, $id]);

    $stmt->execute([$id]);
    $fresh = $stmt->fetch();

    Response::json([
        'ok'   => true,
        'user' => Auth::summaryPayload($fresh),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not update customer record.'], 500);
}
