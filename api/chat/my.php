<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\ChatService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo = Database::getConnection();
    $user = ChatService::requireUser($pdo);
    $markRead = !empty($_GET['mark_read']) && (string)$_GET['mark_read'] === '1';

    $convStmt = $pdo->prepare(
        'SELECT id, user_id, created_at, updated_at
         FROM conversations
         WHERE user_id = ?
         LIMIT 1'
    );
    $convStmt->execute([(int)$user['id']]);
    $conv = $convStmt->fetch();

    if (!$conv) {
        Response::json([
            'ok'           => true,
            'conversation' => null,
            'messages'     => [],
            'unread'       => 0,
        ]);
    }

    $convId = (int)$conv['id'];

    if ($markRead) {
        $upd = $pdo->prepare(
            "UPDATE messages
             SET is_read = 1
             WHERE conversation_id = ? AND sender_role = 'admin' AND is_read = 0"
        );
        $upd->execute([$convId]);
    }

    $messages = ChatService::fetchMessages($pdo, $convId);
    $unread = 0;
    foreach ($messages as $m) {
        if ($m['sender_role'] === 'admin' && !$m['is_read']) {
            $unread++;
        }
    }

    Response::json([
        'ok'           => true,
        'conversation' => [
            'id'         => $convId,
            'user_id'    => (int)$conv['user_id'],
            'created_at' => (string)$conv['created_at'],
            'updated_at' => (string)$conv['updated_at'],
        ],
        'messages' => $messages,
        'unread'   => $unread,
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not load your support conversation.'], 500);
}
