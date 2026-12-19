<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');
$token = (string)($_GET['token'] ?? '');

try {
    $pdo = Database::getConnection();
    $res = Auth::validateResetToken($pdo, $token, false);
    if (!$res['ok']) {
        Response::json(['ok' => false, 'error' => $res['error']], 400);
    }
    Response::json(['ok' => true]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Unable to verify reset token.'], 500);
}
