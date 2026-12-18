<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo = Database::getConnection();
    Auth::requireAdmin($pdo);

    $rows = $pdo->query(
        'SELECT id, name, email, phone, role, status, created_at
         FROM users
         ORDER BY id ASC'
    )->fetchAll();

    $users = array_map(static fn(array $r): array => Auth::summaryPayload($r), $rows);

    Response::json(['ok' => true, 'users' => $users]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Failed to load customers.'], 500);
}
