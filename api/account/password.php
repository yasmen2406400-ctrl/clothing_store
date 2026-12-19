<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body    = Response::readJsonBody();
$current = (string)($body['current_password'] ?? '');
$next    = (string)($body['new_password'] ?? '');

if ($current === '') {
    Response::json(['ok' => false, 'field' => 'cur', 'error' => 'Enter your current password.'], 422);
}
$issues = Auth::passwordIssues($next);
if ($issues !== []) {
    Response::json(['ok' => false, 'field' => 'new', 'error' => 'Password needs ' . implode(', ', $issues) . '.'], 422);
}

try {
    $pdo  = Database::getConnection();
    $user = Auth::requireUser($pdo);
    $uid  = (int)$user['id'];
    $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$uid]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($current, (string)$row['password_hash'])) {
        Response::json(['ok' => false, 'field' => 'cur', 'error' => 'Current password is incorrect.'], 401);
    }

    $hash = password_hash($next, PASSWORD_BCRYPT);
    $upd  = $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
    $upd->execute([$hash, $uid]);

    session_regenerate_id(true);
    $_SESSION['last_activity'] = time();

    Response::json(['ok' => true, 'message' => 'Your password has been updated.']);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not update password.'], 500);
}
