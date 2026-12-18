<?php
declare(strict_types=1);

namespace Thread\Core;

use PDO;

/**
 * Shopping cart and promo code calculations backed by MySQL cart_items
 * (and PHP session guest_cart before login).
 */
final class CartService
{
    public const MAX_QTY = 10;

    /**
     * Validate a requested line (product, color, size, quantity) against live DB stock.
     *
     * @return array{ok: bool, error?: string, max?: int, product_id?: int, color_id?: int, color?: string, size?: string, unit_price?: float}
     */
    public static function validateLine(PDO $pdo, int $productId, string $colorName, string $sizeLabel, int $quantity): array
    {
        $stmt = $pdo->prepare(
            'SELECT id, price, sale_price, is_active
             FROM products
             WHERE id = ?
             LIMIT 1'
        );
        $stmt->execute([$productId]);
        $prod = $stmt->fetch();
        if (!$prod || (int)$prod['is_active'] !== 1) {
            return ['ok' => false, 'error' => 'This product is no longer available.'];
        }

        $szStmt = $pdo->prepare(
            'SELECT stock
             FROM product_sizes
             WHERE product_id = ? AND size_label = ?
             LIMIT 1'
        );
        $szStmt->execute([$productId, $sizeLabel]);
        $sz = $szStmt->fetch();
        if (!$sz) {
            return ['ok' => false, 'error' => 'Please choose a valid size.'];
        }

        $colStmt = $pdo->prepare(
            'SELECT id, name, is_unavailable
             FROM product_colors
             WHERE product_id = ? AND LOWER(name) = LOWER(?)
             LIMIT 1'
        );
        $colStmt->execute([$productId, trim($colorName)]);
        $col = $colStmt->fetch();
        if (!$col) {
            return ['ok' => false, 'error' => 'Please choose a valid colour.'];
        }
        if ((int)$col['is_unavailable'] === 1) {
            return ['ok' => false, 'error' => $col['name'] . ' is currently unavailable.'];
        }

        $stock = (int)$sz['stock'];
        $max   = min(self::MAX_QTY, $stock);
        if ($stock <= 0) {
            return ['ok' => false, 'error' => 'Size ' . $sizeLabel . ' is sold out.', 'max' => 0];
        }
        if ($quantity < 1) {
            return ['ok' => false, 'error' => 'Quantity must be at least 1.', 'max' => $max];
        }
        if ($quantity > $max) {
            $msg = ($max === $stock)
                ? "Only {$stock} left in size {$sizeLabel}."
                : 'You can order up to ' . self::MAX_QTY . ' per item.';
            return ['ok' => false, 'error' => $msg, 'max' => $max];
        }

        return [
            'ok'         => true,
            'max'        => $max,
            'product_id' => $productId,
            'color_id'   => (int)$col['id'],
            'color'      => (string)$col['name'],
            'size'       => $sizeLabel,
            'unit_price' => Catalog::unitPrice(
                (float)$prod['price'],
                $prod['sale_price'] !== null ? (float)$prod['sale_price'] : null
            ),
        ];
    }

    /**
     * Add or increment an item in the user's MySQL cart (or PHP session guest cart).
     *
     * @return array{ok: bool, error?: string}
     */
    public static function addItem(PDO $pdo, ?int $userId, int $productId, string $colorName, string $sizeLabel, int $qty): array
    {
        if ($qty < 1) {
            return ['ok' => false, 'error' => 'Quantity must be at least 1.'];
        }

        // First validate color & size exist so we know exact color_id
        $base = self::validateLine($pdo, $productId, $colorName, $sizeLabel, 1);
        if (!$base['ok']) {
            return $base;
        }

        if ($userId !== null) {
            $exStmt = $pdo->prepare(
                'SELECT id, quantity
                 FROM cart_items
                 WHERE user_id = ? AND product_id = ? AND product_color_id = ? AND size_label = ?
                 LIMIT 1'
            );
            $exStmt->execute([$userId, $productId, $base['color_id'], $sizeLabel]);
            $existing = $exStmt->fetch();
            $newQty   = $qty + ($existing ? (int)$existing['quantity'] : 0);

            $check = self::validateLine($pdo, $productId, $base['color'], $sizeLabel, $newQty);
            if (!$check['ok']) {
                return $check;
            }

            if ($existing) {
                $upd = $pdo->prepare('UPDATE cart_items SET quantity = ? WHERE id = ?');
                $upd->execute([$newQty, (int)$existing['id']]);
            } else {
                $ins = $pdo->prepare(
                    'INSERT INTO cart_items (user_id, product_id, product_color_id, size_label, quantity)
                     VALUES (?, ?, ?, ?, ?)'
                );
                $ins->execute([$userId, $productId, $base['color_id'], $sizeLabel, $newQty]);
            }
            return ['ok' => true];
        }

        Auth::startSession();
        $guest = $_SESSION['guest_cart'] ?? [];
        $found = null;
        foreach ($guest as $idx => $g) {
            if ((int)$g['pid'] === $productId && (int)$g['color_id'] === $base['color_id'] && $g['size'] === $sizeLabel) {
                $found = $idx;
                break;
            }
        }
        $newQty = $qty + ($found !== null ? (int)$guest[$found]['qty'] : 0);
        $check  = self::validateLine($pdo, $productId, $base['color'], $sizeLabel, $newQty);
        if (!$check['ok']) {
            return $check;
        }
        if ($found !== null) {
            $guest[$found]['qty'] = $newQty;
        } else {
            $guest[] = [
                'pid'      => $productId,
                'color_id' => $base['color_id'],
                'color'    => $base['color'],
                'size'     => $sizeLabel,
                'qty'      => $newQty,
            ];
        }
        $_SESSION['guest_cart'] = array_values($guest);
        return ['ok' => true];
    }

    /**
     * Merge any PHP session guest cart items into MySQL cart_items after login/register.
     */
    public static function mergeGuestCart(PDO $pdo, int $userId): void
    {
        Auth::startSession();
        $guest = $_SESSION['guest_cart'] ?? [];
        if (!is_array($guest) || $guest === []) {
            return;
        }

        foreach ($guest as $g) {
            $pid   = (int)($g['pid'] ?? 0);
            $color = (string)($g['color'] ?? '');
            $size  = (string)($g['size'] ?? '');
            $qty   = max(1, (int)($g['qty'] ?? 1));
            if ($pid > 0 && $color !== '' && $size !== '') {
                self::addItem($pdo, $userId, $pid, $color, $size, $qty);
            }
        }
        unset($_SESSION['guest_cart']);
    }

    /**
     * Load cart lines and server-computed totals for the current user or guest session.
     *
     * @return array<string, mixed>
     */
    public static function getCartSummary(PDO $pdo, ?int $userId): array
    {
        Auth::startSession();
        $rawLines = [];

        if ($userId !== null) {
            $stmt = $pdo->prepare(
                'SELECT ci.id, ci.product_id AS pid, pc.name AS color, ci.size_label AS size, ci.quantity AS qty
                 FROM cart_items ci
                 INNER JOIN product_colors pc ON pc.id = ci.product_color_id
                 WHERE ci.user_id = ?
                 ORDER BY ci.id ASC'
            );
            $stmt->execute([$userId]);
            $rawLines = $stmt->fetchAll();
        } else {
            $guest = $_SESSION['guest_cart'] ?? [];
            foreach ($guest as $idx => $g) {
                $rawLines[] = [
                    'id'    => $idx,
                    'pid'   => (int)$g['pid'],
                    'color' => (string)$g['color'],
                    'size'  => (string)$g['size'],
                    'qty'   => (int)$g['qty'],
                ];
            }
        }

        $items    = [];
        $subtotal = 0.0;
        $allValid = count($rawLines) > 0;

        foreach ($rawLines as $idx => $row) {
            $pid   = (int)$row['pid'];
            $color = (string)$row['color'];
            $size  = (string)$row['size'];
            $qty   = (int)$row['qty'];
            $v     = self::validateLine($pdo, $pid, $color, $size, $qty);
            $unit  = (float)($v['unit_price'] ?? 0);
            if ($unit <= 0) {
                $pStmt = $pdo->prepare('SELECT price, sale_price FROM products WHERE id = ? LIMIT 1');
                $pStmt->execute([$pid]);
                if ($pr = $pStmt->fetch()) {
                    $unit = Catalog::unitPrice((float)$pr['price'], $pr['sale_price'] !== null ? (float)$pr['sale_price'] : null);
                }
            }
            $lineTotal = round($unit * $qty, 2);
            $subtotal += $lineTotal;
            if (!$v['ok']) {
                $allValid = false;
            }
            $items[] = [
                'id'    => (int)$row['id'],
                'idx'   => $idx,
                'pid'   => $pid,
                'color' => $color,
                'size'  => $size,
                'qty'   => $qty,
                'unit'  => $unit,
                'total' => $lineTotal,
                'v'     => [
                    'ok'    => $v['ok'],
                    'error' => $v['error'] ?? null,
                    'max'   => $v['max'] ?? null,
                ],
            ];
        }

        $subtotal = round($subtotal, 2);
        $promoCode = strtoupper(trim((string)($_SESSION['promo_code'] ?? '')));
        $promoRes  = self::evaluatePromo($pdo, $promoCode, $subtotal);
        if (!$promoRes['ok']) {
            $promoCode = '';
        }

        $discount = $promoRes['ok'] ? (float)$promoRes['discount'] : 0.0;
        $cfg      = Response::config();
        $freeShip = (float)($cfg['app']['free_shipping'] ?? 1500.0);
        $shipFee  = (float)($cfg['app']['shipping_fee'] ?? 60.0);
        $after    = max(0.0, $subtotal - $discount);
        $shipping = count($items) === 0 ? 0.0 : ($after >= $freeShip ? 0.0 : $shipFee);
        $total    = round($after + $shipping, 2);

        return [
            'items'    => $items,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'promo'    => $promoCode,
            'shipping' => $shipping,
            'total'    => $total,
            'valid'    => $allValid,
        ];
    }

    /**
     * Validate a promo code against promo_codes table and compute discount.
     *
     * @return array{ok: bool, code?: string, label?: string, discount?: float, error?: string}
     */
    public static function evaluatePromo(PDO $pdo, string $code, float $subtotal): array
    {
        $code = strtoupper(trim($code));
        if ($code === '') {
            return ['ok' => false, 'error' => 'Please enter a promo code.'];
        }

        $stmt = $pdo->prepare(
            'SELECT code, discount_pct, min_subtotal, label, is_active
             FROM promo_codes
             WHERE code = ? AND is_active = 1
             LIMIT 1'
        );
        $stmt->execute([$code]);
        $pr = $stmt->fetch();
        if (!$pr) {
            return ['ok' => false, 'error' => 'That promo code is not valid.'];
        }

        $min = (float)$pr['min_subtotal'];
        if ($subtotal < $min) {
            return [
                'ok'    => false,
                'error' => sprintf('This code needs a EGP %s minimum order.', number_format($min, 0)),
            ];
        }

        $discount = round($subtotal * ((int)$pr['discount_pct'])) / 100.0;
        return [
            'ok'       => true,
            'code'     => (string)$pr['code'],
            'label'    => (string)$pr['label'],
            'discount' => round($discount, 2),
        ];
    }
}
