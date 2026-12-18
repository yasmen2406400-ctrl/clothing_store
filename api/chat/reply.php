<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\ChatService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

$convId = (int)($body['conversation_id'] ?? 0);
$rawText = (string)($body['body'] ?? '');

if ($convId <= 0) {
    Response::json(['ok' => false, 'error' => 'Conversation id is required.'], 422);
}

$err = ChatService::validateBody($rawText);
if ($err !== null) {
    Response::json(['ok' => false, 'field' => 'body', 'error' => $err], 422);
}

try {
    $pdo = Database::getConnection();
    $admin = ChatService::requireAdmin($pdo);

    $pdo->beginTransaction();

    $chk = $pdo->prepare('SELECT id FROM conversations WHERE id = ? LIMIT 1');
    $chk->execute([$convId]);
    if (!$chk->fetch()) {
        $pdo->rollBack();
        Response::json(['ok' => false, 'error' => 'Conversation not found.'], 404);
    }

    $mark = $pdo->prepare(
        "UPDATE messages
         SET is_read = 1
         WHERE conversation_id = ? AND sender_role = 'customer' AND is_read = 0"
    );
    $mark->execute([$convId]);

    $ins = $pdo->prepare(
        "INSERT INTO messages (conversation_id, sender_role, sender_user_id, body, is_read)
         VALUES (?, 'admin', ?, ?, 0)"
    );
    $ins->execute([$convId, (int)$admin['id'], trim($rawText)]);

    $touch = $pdo->prepare('UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    $touch->execute([$convId]);

    $pdo->commit();

    Response::json([
        'ok'       => true,
        'messages' => ChatService::fetchMessages($pdo, $convId),
    ], 201);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not send reply.'], 500);
}
