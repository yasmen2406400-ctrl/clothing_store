<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$name    = trim((string)($body['name'] ?? ''));
$email   = strtolower(trim((string)($body['email'] ?? '')));
$topic   = trim((string)($body['topic'] ?? 'General')) ?: 'General';
$orderNo = trim((string)($body['order_number'] ?? ''));
$message = trim((string)($body['message'] ?? ''));

if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    Response::json(['ok' => false, 'field' => 'name', 'error' => 'Please enter your name (2–120 characters).'], 422);
}
if ($email === '' || mb_strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::json(['ok' => false, 'field' => 'email', 'error' => 'Please enter a valid email address.'], 422);
}
if (mb_strlen($topic) > 80) {
    $topic = mb_substr($topic, 0, 80);
}
if ($orderNo !== '' && (!preg_match('/^[A-Za-z0-9#-]{1,30}$/', $orderNo))) {
    Response::json(['ok' => false, 'field' => 'order_number', 'error' => 'Order number may only contain letters, numbers, # or - (up to 30 characters).'], 422);
}
if (mb_strlen($message) < 10) {
    Response::json(['ok' => false, 'field' => 'message', 'error' => 'Please enter a message (at least 10 characters).'], 422);
}
if (mb_strlen($message) > 2000) {
    Response::json(['ok' => false, 'field' => 'message', 'error' => 'Message is too long (maximum 2000 characters).'], 422);
}

try {
    $pdo = Database::getConnection();
    $ins = $pdo->prepare(
        'INSERT INTO contact_messages (name, email, topic, order_number, message)
         VALUES (?, ?, ?, ?, ?)'
    );
    $ins->execute([
        $name,
        $email,
        $topic,
        $orderNo !== '' ? $orderNo : null,
        $message,
    ]);

    Response::json(['ok' => true, 'id' => (int)$pdo->lastInsertId()], 201);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not send your message. Please try again.'], 500);
}
