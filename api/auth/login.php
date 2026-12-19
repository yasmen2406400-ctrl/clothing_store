<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$email    = strtolower(trim((string)($body['email'] ?? '')));
$password = (string)($body['password'] ?? '');

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
    Response::json(['ok' => false, 'error' => 'Incorrect email or password. Please check your details and try again.'], 422);
}

try {
    $pdo = Database::getConnection();

    $stmt = $pdo->prepare(
        'SELECT id, name, email, phone, password_hash, role, status,
                failed_login_attempts, locked_until,
                TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS lock_remaining,
                created_at
         FROM users
         WHERE email = ?
         LIMIT 1'
    );
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if ($user && $user['locked_until'] !== null && (int)$user['lock_remaining'] > 0) {
        $secs = (int)$user['lock_remaining'];
        Response::json([
            'ok'    => false,
            'error' => "Too many failed attempts. Try again in {$secs} seconds.",
        ], 429);
    }

    if (!$user || !password_verify($password, (string)$user['password_hash'])) {
        if ($user) {
            Auth::recordFailedLogin($pdo, (int)$user['id'], (int)$user['failed_login_attempts']);
        }
        Response::json([
            'ok'    => false,
            'error' => 'Incorrect email or password. Please check your details and try again.',
        ], 401);
    }

    if ($user['status'] === 'restricted') {
        Response::json([
            'ok'    => false,
            'error' => 'This account has been restricted. Please contact support.',
        ], 403);
    }

    if ((int)$user['failed_login_attempts'] > 0 || $user['locked_until'] !== null) {
        $clr = $pdo->prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?');
        $clr->execute([(int)$user['id']]);
    }

    Auth::loginSession($user);
    CartService::mergeGuestCart($pdo, (int)$user['id']);
    Response::json(['ok' => true, 'user' => Auth::userPayload($pdo, $user)]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Login failed. Please try again.'], 500);
}
