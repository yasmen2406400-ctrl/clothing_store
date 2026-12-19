<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body  = Response::readJsonBody();
$email = strtolower(trim((string)($body['email'] ?? '')));

if ($email === '' || mb_strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::json(['ok' => false, 'error' => 'That email address doesn’t look right.'], 422);
}

$neutralMsg = "If this email is registered, you'll receive a reset link.";

try {
    $pdo = Database::getConnection();
    $stmt = $pdo->prepare('SELECT id, email FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user) {
        Response::json(['ok' => true, 'message' => $neutralMsg]);
    }

    $token     = bin2hex(random_bytes(16));
    $tokenHash = hash('sha256', $token);

    $pdo->beginTransaction();
    $cleanup = $pdo->prepare('DELETE FROM password_resets WHERE user_id = ? AND (used_at IS NOT NULL OR expires_at <= NOW())');
    $cleanup->execute([(int)$user['id']]);

    $ins = $pdo->prepare(
        'INSERT INTO password_resets (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))'
    );
    $ins->execute([(int)$user['id'], $tokenHash]);
    $pdo->commit();

    $cfg     = Response::config();
    $logPath = $cfg['app']['reset_log_path'] ?? null;
    if (is_string($logPath) && $logPath !== '') {
        $dir = dirname($logPath);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $line = sprintf("[%s] PASSWORD_RESET email=%s token=%s\n", date('c'), $user['email'], $token);
        @file_put_contents($logPath, $line, FILE_APPEND | LOCK_EX);
    }

    Response::json([
        'ok'        => true,
        'message'   => $neutralMsg,
        'token'     => $token,
        'resetPath' => 'reset-password.html?token=' . $token,
    ]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not process password reset request.'], 500);
}
