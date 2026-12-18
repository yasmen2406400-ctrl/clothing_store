<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

final class ChatService
{
    public const MAX_MESSAGE_LEN = 2000;

    public static function requireUser(PDO $pdo): array
    {
        return Auth::requireUser($pdo, 'Please log in to continue.');
    }

    public static function requireAdmin(PDO $pdo): array
    {
        return Auth::requireAdmin($pdo);
    }

    public static function validateBody(string $body): ?string
    {
        $trimmed = trim($body);
        if ($trimmed === '') {
            return 'Please write a message before sending.';
        }
        if (mb_strlen($trimmed) > self::MAX_MESSAGE_LEN) {
            return 'Message is too long (maximum ' . self::MAX_MESSAGE_LEN . ' characters).';
        }
        return null;
    }

    public static function getOrCreateConversation(PDO $pdo, int $userId): int
    {
        $ins = $pdo->prepare('INSERT IGNORE INTO conversations (user_id) VALUES (?)');
        $ins->execute([$userId]);

        $sel = $pdo->prepare('SELECT id FROM conversations WHERE user_id = ? LIMIT 1');
        $sel->execute([$userId]);
        $row = $sel->fetch();
        if (!$row) {
            throw new \RuntimeException('Failed to resolve conversation.');
        }
        return (int)$row['id'];
    }

    public static function formatMessage(array $row): array
    {
        return [
            'id'           => (int)$row['id'],
            'sender_role'  => (string)$row['sender_role'],
            'sender_name'  => $row['sender_name'] !== null ? (string)$row['sender_name'] : ($row['sender_role'] === 'admin' ? 'THREAD Support' : 'Customer'),
            'topic'        => $row['topic'] !== null ? (string)$row['topic'] : null,
            'order_number' => $row['order_number'] !== null ? (string)$row['order_number'] : null,
            'body'         => (string)$row['body'],
            'is_read'      => (bool)$row['is_read'],
            'created_at'   => (string)$row['created_at'],
        ];
    }

    public static function fetchMessages(PDO $pdo, int $conversationId): array
    {
        $stmt = $pdo->prepare(
            'SELECT m.id, m.sender_role, m.topic, m.order_number, m.body, m.is_read, m.created_at, u.name AS sender_name
             FROM messages m
             LEFT JOIN users u ON u.id = m.sender_user_id
             WHERE m.conversation_id = ?
             ORDER BY m.created_at ASC, m.id ASC'
        );
        $stmt->execute([$conversationId]);
        return array_map([self::class, 'formatMessage'], $stmt->fetchAll());
    }
}
