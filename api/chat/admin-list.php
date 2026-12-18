<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\ChatService;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo = Database::getConnection();
    ChatService::requireAdmin($pdo);

    $convSql = "
        SELECT
            c.id,
            c.user_id,
            c.created_at,
            c.updated_at,
            u.name AS customer_name,
            u.email AS customer_email,
            (
                SELECT m1.body
                FROM messages m1
                WHERE m1.conversation_id = c.id
                ORDER BY m1.created_at DESC, m1.id DESC
                LIMIT 1
            ) AS last_message,
            (
                SELECT m2.sender_role
                FROM messages m2
                WHERE m2.conversation_id = c.id
                ORDER BY m2.created_at DESC, m2.id DESC
                LIMIT 1
            ) AS last_sender_role,
            (
                SELECT m3.created_at
                FROM messages m3
                WHERE m3.conversation_id = c.id
                ORDER BY m3.created_at DESC, m3.id DESC
                LIMIT 1
            ) AS last_at,
            (
                SELECT COUNT(*)
                FROM messages m4
                WHERE m4.conversation_id = c.id
            ) AS message_count,
            (
                SELECT COUNT(*)
                FROM messages m5
                WHERE m5.conversation_id = c.id
                  AND m5.sender_role = 'customer'
                  AND m5.is_read = 0
            ) AS unread_count
        FROM conversations c
        INNER JOIN users u ON u.id = c.user_id
        ORDER BY COALESCE(last_at, c.updated_at) DESC, c.id DESC
    ";
    $rows = $pdo->query($convSql)->fetchAll();

    $conversations = [];
    $totalUnread = 0;
    foreach ($rows as $r) {
        $unread = (int)$r['unread_count'];
        $totalUnread += $unread;
        $conversations[] = [
            'id'               => (int)$r['id'],
            'user_id'          => (int)$r['user_id'],
            'customer_name'    => (string)$r['customer_name'],
            'customer_email'   => (string)$r['customer_email'],
            'last_message'     => $r['last_message'] !== null ? (string)$r['last_message'] : '',
            'last_sender_role' => $r['last_sender_role'] !== null ? (string)$r['last_sender_role'] : null,
            'last_at'          => (string)($r['last_at'] ?? $r['updated_at']),
            'message_count'    => (int)$r['message_count'],
            'unread_count'     => $unread,
        ];
    }

    $guestSql = '
        SELECT id, name, email, topic, order_number, message, created_at
        FROM contact_messages
        ORDER BY created_at DESC, id DESC
    ';
    $guests = [];
    foreach ($pdo->query($guestSql)->fetchAll() as $g) {
        $guests[] = [
            'id'           => (int)$g['id'],
            'name'         => (string)$g['name'],
            'email'        => (string)$g['email'],
            'topic'        => (string)$g['topic'],
            'order_number' => $g['order_number'] !== null ? (string)$g['order_number'] : null,
            'message'      => (string)$g['message'],
            'created_at'   => (string)$g['created_at'],
        ];
    }

    Response::json([
        'ok'            => true,
        'conversations' => $conversations,
        'guests'        => $guests,
        'total_unread'  => $totalUnread,
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not load support messages.'], 500);
}
