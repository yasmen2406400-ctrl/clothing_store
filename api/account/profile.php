<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body  = Response::readJsonBody();
$name  = trim((string)($body['name'] ?? ''));
$phone = Auth::normalizePhone((string)($body['phone'] ?? ''));

if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    Response::json(['ok' => false, 'field' => 'name', 'error' => 'Please enter your full name (2–120 characters).'], 422);
}
if (!Auth::isValidPhone($phone)) {
    Response::json(['ok' => false, 'field' => 'phone', 'error' => 'Enter a valid Egyptian mobile number (e.g. 01012345678).'], 422);
}

try {
    $pdo  = Database::getConnection();
    $user = Auth::requireUser($pdo);
    $uid  = (int)$user['id'];
    $upd = $pdo->prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?');
    $upd->execute([$name, $phone, $uid]);

    $fresh = Auth::sessionState($pdo);
    Response::json(['ok' => true, 'user' => $fresh['user']]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not save profile changes.'], 500);
}
