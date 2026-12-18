<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\CartService;
use Thread\Core\Catalog;
use Thread\Core\Database;
use Thread\Core\OrderService;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

try {
    $pdo       = Database::getConnection();
    $authUser  = Auth::requireUser($pdo, 'Please log in to place an order.');
    $uid       = (int)$authUser['id'];
    $userEmail = (string)$authUser['email'];

    $payMethod = strtolower(trim((string)($body['payment_method'] ?? 'cod')));
    if (!in_array($payMethod, ['cod', 'card'], true)) {
        Response::json(['ok' => false, 'error' => 'Please choose a valid payment method (Cash on delivery or Card).'], 422);
    }

    $cardLast4 = null;
    if ($payMethod === 'card') {
        $card   = is_array($body['card'] ?? null) ? $body['card'] : [];
        $digits = preg_replace('/\D+/', '', (string)($card['number'] ?? '')) ?? '';
        $cName  = trim((string)($card['name'] ?? ''));
        $cExp   = trim((string)($card['expiry'] ?? ''));
        $cCvv   = trim((string)($card['cvv'] ?? ''));

        if (!OrderService::luhnValid($digits)) {
            Response::json(['ok' => false, 'error' => 'Enter a valid card number.'], 422);
        }
        if (mb_strlen($cName) < 2 || mb_strlen($cName) > 120) {
            Response::json(['ok' => false, 'error' => 'Enter the name on the card.'], 422);
        }
        if (!preg_match('/^(0[1-9]|1[0-2])\/(\d{2})$/', $cExp, $m)) {
            Response::json(['ok' => false, 'error' => 'Enter a valid, future expiry date.'], 422);
        }
        $expMonth = (int)$m[1];
        $expYear  = 2000 + (int)$m[2];
        $expTs    = mktime(23, 59, 59, $expMonth + 1, 0, $expYear);
        if ($expTs === false || $expTs < time()) {
            Response::json(['ok' => false, 'error' => 'Enter a valid, future expiry date.'], 422);
        }
        if (!preg_match('/^\d{3,4}$/', $cCvv)) {
            Response::json(['ok' => false, 'error' => 'Enter the 3 or 4 digit CVV.'], 422);
        }
        if ($digits === '4000000000000002') {
            Response::json([
                'ok'    => false,
                'error' => 'Your card was declined. No order was placed and you have not been charged. Please try another payment method.',
            ], 402);
        }
        $cardLast4 = substr($digits, -4);
    }

    $pdo->beginTransaction();

    // 1. Resolve shipping address
    $addressId = isset($body['address_id']) ? (int)$body['address_id'] : 0;
    $saveNew   = !empty($body['save_address']);

    if ($addressId > 0) {
        $addrStmt = $pdo->prepare(
            'SELECT recipient_name, phone, street_line, city
             FROM user_addresses
             WHERE id = ? AND user_id = ?
             LIMIT 1'
        );
        $addrStmt->execute([$addressId, $uid]);
        $aRow = $addrStmt->fetch();
        if (!$aRow) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Selected shipping address was not found.'], 422);
        }
        $shipName  = (string)$aRow['recipient_name'];
        $shipPhone = (string)$aRow['phone'];
        $shipLine  = (string)$aRow['street_line'];
        $shipCity  = (string)$aRow['city'];
    } else {
        $addr      = is_array($body['address'] ?? null) ? $body['address'] : [];
        $shipName  = trim((string)($addr['name'] ?? ''));
        $shipPhone = Auth::normalizePhone((string)($addr['phone'] ?? ''));
        $shipLine  = trim((string)($addr['line'] ?? ''));
        $shipCity  = trim((string)($addr['city'] ?? ''));
        $shipLabel = trim((string)($addr['label'] ?? 'Shipping')) ?: 'Shipping';

        if (mb_strlen($shipName) < 2 || mb_strlen($shipName) > 120 || !Auth::isValidPhone($shipPhone) || mb_strlen($shipLine) <= 4 || mb_strlen($shipLine) > 255 || $shipCity === '' || mb_strlen($shipCity) > 100 || mb_strlen($shipLabel) > 60) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Please complete all shipping address fields with valid details.'], 422);
        }

        if ($saveNew) {
            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM user_addresses WHERE user_id = ?');
            $cntStmt->execute([$uid]);
            $isDef = ((int)$cntStmt->fetchColumn()) === 0 ? 1 : 0;

            $insAddr = $pdo->prepare(
                'INSERT INTO user_addresses (user_id, label, recipient_name, phone, street_line, city, is_default)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $insAddr->execute([$uid, $shipLabel, $shipName, $shipPhone, $shipLine, $shipCity, $isDef]);
        }
    }

    // 2. Load cart_items and verify stock under row locks
    $cartStmt = $pdo->prepare(
        'SELECT ci.id, ci.product_id, ci.product_color_id, ci.size_label, ci.quantity,
                p.name AS product_name, p.type_slug, p.price, p.sale_price, p.is_active,
                pc.name AS color_name, pc.hex AS color_hex, pc.image_url AS color_image, pc.is_unavailable
         FROM cart_items ci
         INNER JOIN products p ON p.id = ci.product_id
         INNER JOIN product_colors pc ON pc.id = ci.product_color_id
         WHERE ci.user_id = ?
         ORDER BY ci.id ASC
         FOR UPDATE'
    );
    $cartStmt->execute([$uid]);
    $cartLines = $cartStmt->fetchAll();

    if ($cartLines === []) {
        $pdo->rollBack();
        Response::json(['ok' => false, 'error' => 'Your cart is empty.'], 400);
    }

    $lockSizeStmt = $pdo->prepare(
        'SELECT stock FROM product_sizes WHERE product_id = ? AND size_label = ? LIMIT 1 FOR UPDATE'
    );
    $imgStmt = $pdo->prepare(
        'SELECT image_url FROM product_images WHERE product_id = ? ORDER BY is_main DESC, sort_order ASC, id ASC LIMIT 1'
    );

    $orderItems = [];
    $subtotal   = 0.0;

    foreach ($cartLines as $line) {
        $pid   = (int)$line['product_id'];
        $size  = (string)$line['size_label'];
        $qty   = (int)$line['quantity'];

        if ((int)$line['is_active'] !== 1) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => $line['product_name'] . ' is no longer available.'], 409);
        }
        if ((int)$line['is_unavailable'] === 1) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => $line['product_name'] . ' (' . $line['color_name'] . ') is currently unavailable.'], 409);
        }
        if ($qty < 1 || $qty > CartService::MAX_QTY) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Invalid quantity for ' . $line['product_name'] . '.'], 422);
        }

        $lockSizeStmt->execute([$pid, $size]);
        $szRow = $lockSizeStmt->fetch();
        $stock = $szRow ? (int)$szRow['stock'] : 0;

        if ($stock <= 0) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => $line['product_name'] . " (size {$size}) is sold out."], 409);
        }
        if ($qty > $stock) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => "Only {$stock} left for " . $line['product_name'] . " in size {$size}."], 409);
        }

        $unitPrice = Catalog::unitPrice(
            (float)$line['price'],
            $line['sale_price'] !== null ? (float)$line['sale_price'] : null
        );
        $subtotal += round($unitPrice * $qty, 2);

        $imageUrl = $line['color_image'] !== null ? (string)$line['color_image'] : null;
        if ($imageUrl === null || $imageUrl === '') {
            $imgStmt->execute([$pid]);
            $imgRow   = $imgStmt->fetch();
            $imageUrl = $imgRow ? (string)$imgRow['image_url'] : null;
        }

        $orderItems[] = [
            'product_id'      => $pid,
            'product_name'    => (string)$line['product_name'],
            'product_type'    => (string)$line['type_slug'],
            'color_name'      => (string)$line['color_name'],
            'color_hex'       => (string)$line['color_hex'],
            'image_url'       => $imageUrl,
            'size_label'      => $size,
            'quantity'        => $qty,
            'unit_price_paid' => $unitPrice,
        ];
    }

    // 3. Server-side promo & totals calculation
    $subtotal = round($subtotal, 2);
    Auth::startSession();
    $rawPromo  = strtoupper(trim((string)($body['promo_code'] ?? ($_SESSION['promo_code'] ?? ''))));
    $promoCode = null;
    $discount  = 0.0;

    if ($rawPromo !== '') {
        $eval = CartService::evaluatePromo($pdo, $rawPromo, $subtotal);
        if ($eval['ok']) {
            $promoCode = $eval['code'];
            $discount  = (float)$eval['discount'];
        }
    }

    $cfg      = Response::config();
    $freeShip = (float)($cfg['app']['free_shipping'] ?? 1500.0);
    $shipFee  = (float)($cfg['app']['shipping_fee'] ?? 60.0);
    $after    = max(0.0, $subtotal - $discount);
    $shipping = ($after >= $freeShip) ? 0.0 : $shipFee;
    $total    = round($after + $shipping, 2);

    // 4. Insert order
    $insOrder = $pdo->prepare(
        'INSERT INTO orders (
            user_id, customer_email, shipping_name, shipping_phone, shipping_line, shipping_city,
            payment_method, card_last4, promo_code, subtotal, discount_amount, shipping_fee, total, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'Pending\')'
    );
    $insOrder->execute([
        $uid,
        $userEmail,
        $shipName,
        $shipPhone,
        $shipLine,
        $shipCity,
        $payMethod,
        $cardLast4,
        $promoCode,
        $subtotal,
        $discount,
        $shipping,
        $total,
    ]);
    $orderId = (int)$pdo->lastInsertId();

    // 5. Insert order_items and deduct stock in product_sizes
    $insItem = $pdo->prepare(
        'INSERT INTO order_items (
            order_id, product_id, product_name, product_type, color_name, color_hex,
            image_url, size_label, quantity, unit_price_paid
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $decStock = $pdo->prepare(
        'UPDATE product_sizes
         SET stock = stock - ?
         WHERE product_id = ? AND size_label = ? AND stock >= ?'
    );

    foreach ($orderItems as $it) {
        $insItem->execute([
            $orderId,
            $it['product_id'],
            $it['product_name'],
            $it['product_type'],
            $it['color_name'],
            $it['color_hex'],
            $it['image_url'],
            $it['size_label'],
            $it['quantity'],
            $it['unit_price_paid'],
        ]);

        $decStock->execute([
            $it['quantity'],
            $it['product_id'],
            $it['size_label'],
            $it['quantity'],
        ]);
        if ($decStock->rowCount() !== 1) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Stock changed while placing your order. Please try again.'], 409);
        }
    }

    // 6. Insert initial order_status_history
    $insHist = $pdo->prepare(
        'INSERT INTO order_status_history (order_id, status, note) VALUES (?, \'Pending\', \'Order placed\')'
    );
    $insHist->execute([$orderId]);

    // 7. Empty user's cart_items & promo session
    $clrCart = $pdo->prepare('DELETE FROM cart_items WHERE user_id = ?');
    $clrCart->execute([$uid]);
    unset($_SESSION['promo_code']);

    $pdo->commit();

    // Refresh user payload (in case a new address was saved)
    $freshState = Auth::sessionState($pdo);
    Response::json([
        'ok'    => true,
        'order' => OrderService::getById($pdo, $orderId, $uid),
        'user'  => $freshState['user'] ?? $authUser,
    ], 201);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not place your order. Please try again.'], 500);
}
