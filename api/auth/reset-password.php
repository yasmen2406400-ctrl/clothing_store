<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body     = Response::readJsonBody();
$token    = (string)($body['token'] ?? '');
$password = (string)($body['password'] ?? '');

$pwIssues = Auth::passwordIssues($password);
if ($pwIssues !== []) {
    Response::json(['ok' => false, 'error' => 'Password needs ' . implode(', ', $pwIssues) . '.'], 422);
}

try {
    $pdo = Database::getConnection();
    $pdo->beginTransaction();

    $res = Auth::validateResetToken($pdo, $token, true);
    if (!$res['ok']) {
        $pdo->rollBack();
        Response::json(['ok' => false, 'error' => $res['error']], 400);
    }

    $row  = $res['row'];
    $hash = password_hash($password, PASSWORD_BCRYPT);

    $updUser = $pdo->prepare(
        'UPDATE users
         SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL
         WHERE id = ?'
    );
    $updUser->execute([$hash, (int)$row['user_id']]);

    $updReset = $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = ?');
    $updReset->execute([(int)$row['id']]);

    $pdo->commit();
    Response::json(['ok' => true, 'message' => 'Password reset successfully.']);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not reset password. Please try again.'], 500);
}
