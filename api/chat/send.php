<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\ChatService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

try {
    $pdo = Database::getConnection();
    $user = ChatService::requireUser($pdo);

    $rawMessage = (string)($body['body'] ?? ($body['message'] ?? ''));
    $err = ChatService::validateBody($rawMessage);
    if ($err !== null) {
        Response::json(['ok' => false, 'field' => 'body', 'error' => $err], 422);
    }

    $messageText = trim($rawMessage);
    $topic = trim((string)($body['topic'] ?? ''));
    $topic = $topic !== '' ? mb_substr($topic, 0, 80) : null;
    $orderNo = trim((string)($body['order_number'] ?? ''));
    $orderNo = $orderNo !== '' ? mb_substr($orderNo, 0, 30) : null;

    $pdo->beginTransaction();

    $convId = ChatService::getOrCreateConversation($pdo, (int)$user['id']);

    // Replying acknowledges any previously unread admin replies
    $markStmt = $pdo->prepare(
        "UPDATE messages
         SET is_read = 1
         WHERE conversation_id = ? AND sender_role = 'admin' AND is_read = 0"
    );
    $markStmt->execute([$convId]);

    $ins = $pdo->prepare(
        "INSERT INTO messages (conversation_id, sender_role, sender_user_id, topic, order_number, body, is_read)
         VALUES (?, 'customer', ?, ?, ?, ?, 0)"
    );
    $ins->execute([
        $convId,
        (int)$user['id'],
        $topic,
        $orderNo,
        $messageText,
    ]);

    $touch = $pdo->prepare('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    $touch->execute([$convId]);

    $pdo->commit();

    Response::json([
        'ok'              => true,
        'conversation_id' => $convId,
        'messages'        => ChatService::fetchMessages($pdo, $convId),
        'unread'          => 0,
    ], 201);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not send your message. Please try again.'], 500);
}
