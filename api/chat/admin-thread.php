<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\ChatService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

$convId = (int)($_GET['id'] ?? 0);
if ($convId <= 0) {
    Response::json(['ok' => false, 'error' => 'Conversation id is required.'], 422);
}

try {
    $pdo = Database::getConnection();
    ChatService::requireAdmin($pdo);

    $stmt = $pdo->prepare(
        'SELECT c.id, c.user_id, c.created_at, c.updated_at, u.name AS customer_name, u.email AS customer_email
         FROM conversations c
         INNER JOIN users u ON u.id = c.user_id
         WHERE c.id = ?
         LIMIT 1'
    );
    $stmt->execute([$convId]);
    $conv = $stmt->fetch();

    if (!$conv) {
        Response::json(['ok' => false, 'error' => 'Conversation not found.'], 404);
    }

    $upd = $pdo->prepare(
        "UPDATE messages
         SET is_read = 1
         WHERE conversation_id = ? AND sender_role = 'customer' AND is_read = 0"
    );
    $upd->execute([$convId]);

    Response::json([
        'ok'           => true,
        'conversation' => [
            'id'             => (int)$conv['id'],
            'user_id'        => (int)$conv['user_id'],
            'customer_name'  => (string)$conv['customer_name'],
            'customer_email' => (string)$conv['customer_email'],
            'created_at'     => (string)$conv['created_at'],
            'updated_at'     => (string)$conv['updated_at'],
        ],
        'messages' => ChatService::fetchMessages($pdo, $convId),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not load conversation history.'], 500);
}
