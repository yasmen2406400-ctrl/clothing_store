<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$name     = trim((string)($body['name'] ?? ''));
$email    = strtolower(trim((string)($body['email'] ?? '')));
$phone    = Auth::normalizePhone((string)($body['phone'] ?? ''));
$password = (string)($body['password'] ?? '');

if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    Response::json(['ok' => false, 'field' => 'name', 'error' => 'Please enter your full name (2–120 characters).'], 422);
}
if ($email === '' || mb_strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::json(['ok' => false, 'field' => 'email', 'error' => 'That email address doesn’t look right.'], 422);
}
if (!Auth::isValidPhone($phone)) {
    Response::json(['ok' => false, 'field' => 'phone', 'error' => 'Enter a valid Egyptian mobile number (e.g. 01012345678).'], 422);
}
$pwIssues = Auth::passwordIssues($password);
if ($pwIssues !== []) {
    Response::json(['ok' => false, 'field' => 'password', 'error' => 'Password needs ' . implode(', ', $pwIssues) . '.'], 422);
}

try {
    $pdo = Database::getConnection();

    $dupStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $dupStmt->execute([$email]);
    if ($dupStmt->fetch()) {
        Response::json(['ok' => false, 'field' => 'email', 'error' => 'An account with this email already exists.'], 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $ins = $pdo->prepare(
        'INSERT INTO users (name, email, phone, password_hash, role, status)
         VALUES (?, ?, ?, ?, \'customer\', \'active\')'
    );
    $ins->execute([$name, $email, $phone, $hash]);
    $userId = (int)$pdo->lastInsertId();

    $getStmt = $pdo->prepare(
        'SELECT id, name, email, phone, role, status, created_at
         FROM users
         WHERE id = ?
         LIMIT 1'
    );
    $getStmt->execute([$userId]);
    $userRow = $getStmt->fetch();

    Auth::loginSession($userRow);
    CartService::mergeGuestCart($pdo, $userId);
    Response::json(['ok' => true, 'user' => Auth::userPayload($pdo, $userRow)], 201);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Registration failed. Please try again.'], 500);
}
