<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

/**
 * Order formatting, creation (transactional), lookup, and status transitions.
 */
final class OrderService
{
    public const STATUSES = ['Pending', 'Processing', 'Shipped', 'Out for delivery', 'Delivered'];

    /**
     * Allowed next statuses from the current order status.
     *
     * @return string[]
     */
    public static function nextStatuses(string $status): array
    {
        $idx = array_search($status, self::STATUSES, true);
        if ($idx === false || $idx >= count(self::STATUSES) - 1) {
            return [];
        }
        $next = [self::STATUSES[$idx + 1]];
        if ($idx <= 1) {
            $next[] = 'Cancelled';
        }
        return $next;
    }

    /**
     * Format payment label for frontend display from DB enum + card_last4.
     */
    public static function formatPaymentLabel(string $method, ?string $cardLast4): string
    {
        return match ($method) {
            'card'     => $cardLast4 ? 'Card ending ' . $cardLast4 : 'Card',
            'instapay' => 'InstaPay',
            default    => 'Cash on delivery',
        };
    }

    /**
     * Hydrate orders with line items and status history.
     *
     * @param array<int, array<string, mixed>> $orderRows
     * @return array<int, array<string, mixed>>
     */
    public static function hydrateOrders(PDO $pdo, array $orderRows): array
    {
        if ($orderRows === []) {
            return [];
        }

        $ids = array_map(static fn(array $r): int => (int)$r['id'], $orderRows);
        $ph  = implode(',', array_fill(0, count($ids), '?'));

        $itemsByOrder = [];
        $iStmt = $pdo->prepare(
            "SELECT order_id, product_id, product_name, product_type, color_name, color_hex,
                    image_url, size_label, quantity, unit_price_paid
             FROM order_items
             WHERE order_id IN ({$ph})
             ORDER BY id ASC"
        );
        $iStmt->execute($ids);
        foreach ($iStmt->fetchAll() as $it) {
            $itemsByOrder[(int)$it['order_id']][] = [
                'pid'      => $it['product_id'] !== null ? (int)$it['product_id'] : null,
                'name'     => (string)$it['product_name'],
                'type'     => (string)$it['product_type'],
                'size'     => (string)$it['size_label'],
                'color'    => (string)$it['color_name'],
                'colorHex' => (string)$it['color_hex'],
                'image'    => $it['image_url'] !== null ? (string)$it['image_url'] : null,
                'qty'      => (int)$it['quantity'],
                'price'    => (float)$it['unit_price_paid'],
            ];
        }

        $histByOrder = [];
        $hStmt = $pdo->prepare(
            "SELECT order_id, status, note, changed_at
             FROM order_status_history
             WHERE order_id IN ({$ph})
             ORDER BY changed_at ASC, id ASC"
        );
        $hStmt->execute($ids);
        foreach ($hStmt->fetchAll() as $h) {
            $histByOrder[(int)$h['order_id']][] = [
                'status' => (string)$h['status'],
                'at'     => str_replace(' ', 'T', (string)$h['changed_at']),
                'note'   => (string)($h['note'] ?? ''),
            ];
        }

        $result = [];
        foreach ($orderRows as $r) {
            $oid = (int)$r['id'];
            $result[] = [
                'id'           => $oid,
                'uid'          => (int)$r['user_id'],
                'email'        => (string)$r['customer_email'],
                'customerName' => (string)($r['customer_name'] ?? ''),
                'date'         => str_replace(' ', 'T', (string)$r['placed_at']),
                'items'        => $itemsByOrder[$oid] ?? [],
                'subtotal'     => (float)$r['subtotal'],
                'discount'     => (float)$r['discount_amount'],
                'promo'        => (string)($r['promo_code'] ?? ''),
                'shipping'     => (float)$r['shipping_fee'],
                'total'        => (float)$r['total'],
                'payment'      => self::formatPaymentLabel((string)$r['payment_method'], $r['card_last4'] !== null ? (string)$r['card_last4'] : null),
                'address'      => [
                    'name'  => (string)$r['shipping_name'],
                    'phone' => (string)$r['shipping_phone'],
                    'line'  => (string)$r['shipping_line'],
                    'city'  => (string)$r['shipping_city'],
                ],
                'status'     => (string)$r['status'],
                'history'    => $histByOrder[$oid] ?? [],
                'carrier'    => (string)($r['carrier'] ?? ''),
                'trackingNo' => (string)($r['tracking_no'] ?? ''),
            ];
        }

        return $result;
    }

    /**
     * Fetch a single hydrated order by ID (optionally restricted to user_id).
     */
    public static function getById(PDO $pdo, int $orderId, ?int $userId = null): ?array
    {
        $sql = 'SELECT o.*, u.name AS customer_name
                FROM orders o
                LEFT JOIN users u ON u.id = o.user_id
                WHERE o.id = ?'
            . ($userId !== null ? ' AND o.user_id = ?' : '')
            . ' LIMIT 1';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($userId !== null ? [$orderId, $userId] : [$orderId]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        return self::hydrateOrders($pdo, [$row])[0];
    }

    /**
     * Luhn validation for card numbers.
     */
    public static function luhnValid(string $digits): bool
    {
        $len = strlen($digits);
        if ($len < 13 || !ctype_digit($digits)) {
            return false;
        }
        $sum = 0;
        $alt = false;
        for ($i = $len - 1; $i >= 0; $i--) {
            $n = (int)$digits[$i];
            if ($alt) {
                $n *= 2;
                if ($n > 9) {
                    $n -= 9;
                }
            }
            $sum += $n;
            $alt = !$alt;
        }
        return ($sum % 10) === 0;
    }
}
