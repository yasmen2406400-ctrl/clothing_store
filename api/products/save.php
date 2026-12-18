<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Catalog;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('POST');
$body = Response::readJsonBody();

try {
    $pdo = Database::getConnection();
    Auth::requireAdmin($pdo);

    $id        = isset($body['id']) ? (int)$body['id'] : 0;
    $name      = trim((string)($body['name'] ?? ''));
    $desc      = trim((string)($body['desc'] ?? ''));
    $category  = trim((string)($body['category'] ?? ''));
    $typeSlug  = trim((string)($body['type'] ?? 'tee')) ?: 'tee';
    $sizeGroup = trim((string)($body['group'] ?? 'tops'));
    $price     = (float)($body['price'] ?? 0);
    $saleRaw   = $body['salePrice'] ?? null;
    $saleTrim  = $saleRaw === null ? '' : trim((string)$saleRaw);
    $saleNum   = ($saleTrim === '') ? null : (is_numeric($saleTrim) ? (float)$saleTrim : -1.0);
    $salePrice = $saleNum;
    $style     = trim((string)($body['style'] ?? 'casual'));
    $occasion  = trim((string)($body['occasion'] ?? 'everyday'));
    $featured  = !empty($body['featured']) ? 1 : 0;
    $active    = array_key_exists('active', $body) ? (!empty($body['active']) ? 1 : 0) : 1;
    $weatherSuit = strtolower(trim((string)($body['weatherSuitability'] ?? 'all')));
    $waterproof  = !empty($body['waterproof']) ? 1 : 0;
    $hasOccList  = array_key_exists('occasionsList', $body) && is_array($body['occasionsList']);
    $hasStyList  = array_key_exists('stylesList', $body) && is_array($body['stylesList']);
    $occSlugsIn  = $hasOccList ? array_values(array_unique(array_filter(array_map(static fn($s): string => strtolower(trim((string)$s)), $body['occasionsList'])))) : null;
    $stySlugsIn  = $hasStyList ? array_values(array_unique(array_filter(array_map(static fn($s): string => strtolower(trim((string)$s)), $body['stylesList'])))) : null;
    $colorsIn  = is_array($body['colors'] ?? null) ? $body['colors'] : [];
    $colorsOut = is_array($body['colorsOut'] ?? null) ? $body['colorsOut'] : [];
    $stockIn   = is_array($body['stock'] ?? null) ? $body['stock'] : [];
    $imagesIn  = is_array($body['images'] ?? null) ? $body['images'] : [];

    if (mb_strlen($name) < 2 || mb_strlen($name) > 160) {
        Response::json(['ok' => false, 'error' => 'Enter a product name (2–160 characters).'], 422);
    }
    if (mb_strlen($desc) < 10 || mb_strlen($desc) > 2000) {
        Response::json(['ok' => false, 'error' => 'Add a product description (10–2000 characters).'], 422);
    }
    if (!is_numeric($body['price'] ?? null) || $price <= 0 || $price > 999999.99) {
        Response::json(['ok' => false, 'error' => 'Enter a valid price between 0.01 and 999,999.99.'], 422);
    }
    if ($salePrice !== null && ($salePrice <= 0.0 || $salePrice >= $price)) {
        Response::json(['ok' => false, 'error' => 'Sale price must be empty, or greater than 0 and lower than the price.'], 422);
    }
    if (!in_array($style, ['casual', 'smart', 'street', 'formal'], true)) {
        Response::json(['ok' => false, 'error' => 'Invalid product style.'], 422);
    }
    if (!in_array($occasion, ['everyday', 'work', 'party'], true)) {
        Response::json(['ok' => false, 'error' => 'Invalid occasion.'], 422);
    }
    if (!in_array($weatherSuit, ['hot', 'mild', 'cold', 'all'], true)) {
        Response::json(['ok' => false, 'error' => 'Invalid weather suitability tag.'], 422);
    }

    $occIdMap = [];
    foreach ($pdo->query('SELECT id, slug FROM occasions')->fetchAll() as $oRow) {
        $occIdMap[(string)$oRow['slug']] = (int)$oRow['id'];
    }
    $styIdMap = [];
    foreach ($pdo->query('SELECT id, slug FROM styles')->fetchAll() as $sRow) {
        $styIdMap[(string)$sRow['slug']] = (int)$sRow['id'];
    }
    if ($occSlugsIn !== null) {
        foreach ($occSlugsIn as $sl) {
            if (!isset($occIdMap[$sl])) {
                Response::json(['ok' => false, 'error' => "Unknown occasion tag: {$sl}."], 422);
            }
        }
    }
    if ($stySlugsIn !== null) {
        foreach ($stySlugsIn as $sl) {
            if (!isset($styIdMap[$sl])) {
                Response::json(['ok' => false, 'error' => "Unknown style tag: {$sl}."], 422);
            }
        }
    }

    $catStmt = $pdo->prepare('SELECT id FROM categories WHERE LOWER(name) = LOWER(?) OR LOWER(slug) = LOWER(?) LIMIT 1');
    $catStmt->execute([$category, $category]);
    $catRow = $catStmt->fetch();
    if (!$catRow) {
        Response::json(['ok' => false, 'error' => 'Selected category does not exist.'], 422);
    }
    $categoryId = (int)$catRow['id'];

    $grpStmt = $pdo->prepare('SELECT group_key FROM size_charts WHERE group_key = ? LIMIT 1');
    $grpStmt->execute([$sizeGroup]);
    if (!$grpStmt->fetch()) {
        Response::json(['ok' => false, 'error' => 'Invalid size chart group.'], 422);
    }

    if ($colorsIn === []) {
        Response::json(['ok' => false, 'error' => 'Add at least one colour.'], 422);
    }

    $outLower = array_map(static fn($x): string => strtolower(trim((string)$x)), $colorsOut);
    $cleanColors = [];
    $seenColors  = [];
    foreach ($colorsIn as $c) {
        if (!is_array($c)) {
            continue;
        }
        $cName = trim((string)($c['name'] ?? ''));
        $cHex  = trim((string)($c['hex'] ?? '#1d1d1f'));
        $cImg  = trim((string)($c['image'] ?? ''));
        if ($cName === '') {
            Response::json(['ok' => false, 'error' => 'Give every colour a name.'], 422);
        }
        $key = strtolower($cName);
        if (isset($seenColors[$key])) {
            Response::json(['ok' => false, 'error' => "Duplicate colour name: {$cName}."], 422);
        }
        $seenColors[$key] = true;
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $cHex)) {
            $cHex = '#1d1d1f';
        }
        if ($cImg !== '' && !Catalog::isValidImageUrl($cImg)) {
            Response::json(['ok' => false, 'error' => "Enter a valid colour image URL for {$cName}."], 422);
        }
        $cleanColors[] = [
            'name'           => $cName,
            'hex'            => $cHex,
            'image_url'      => $cImg !== '' ? $cImg : null,
            'is_unavailable' => in_array($key, $outLower, true) ? 1 : 0,
        ];
    }

    $cleanStock = [];
    foreach ($stockIn as $sz => $qty) {
        $szLabel = trim((string)$sz);
        if ($szLabel === '') {
            continue;
        }
        if (!is_scalar($qty) || is_bool($qty) || !preg_match('/^\d+$/', trim((string)$qty)) || (int)$qty > 100000) {
            Response::json(['ok' => false, 'error' => 'Stock must be a whole number between 0 and 100,000.'], 422);
        }
        $cleanStock[$szLabel] = (int)$qty;
    }
    if ($cleanStock === []) {
        Response::json(['ok' => false, 'error' => 'Provide at least one size stock count.'], 422);
    }

    $cleanImages = [];
    foreach ($imagesIn as $u) {
        $url = trim((string)$u);
        if ($url === '') {
            continue;
        }
        if (!Catalog::isValidImageUrl($url)) {
            Response::json(['ok' => false, 'error' => 'Enter valid product image URLs starting with https://, http://, or assets/.'], 422);
        }
        if (!in_array($url, $cleanImages, true)) {
            $cleanImages[] = $url;
        }
    }

    $pdo->beginTransaction();

    if ($id > 0) {
        $chk = $pdo->prepare('SELECT id FROM products WHERE id = ? LIMIT 1');
        $chk->execute([$id]);
        if (!$chk->fetch()) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Product not found.'], 404);
        }
        $upd = $pdo->prepare(
            'UPDATE products
             SET category_id = ?, name = ?, type_slug = ?, size_group = ?, price = ?, sale_price = ?,
                 style = ?, occasion = ?, description = ?, is_featured = ?, is_active = ?
             WHERE id = ?'
        );
        $upd->execute([
            $categoryId, $name, $typeSlug, $sizeGroup, $price, $salePrice,
            $style, $occasion, $desc, $featured, $active, $id,
        ]);
        $productId = $id;
    } else {
        $ins = $pdo->prepare(
            'INSERT INTO products (
                category_id, name, type_slug, size_group, price, sale_price,
                style, occasion, description, is_featured, is_active, added_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURDATE())'
        );
        $ins->execute([
            $categoryId, $name, $typeSlug, $sizeGroup, $price, $salePrice,
            $style, $occasion, $desc, $featured, $active,
        ]);
        $productId = (int)$pdo->lastInsertId();
    }

    // Sync product_colors preserving existing color IDs so cart_items FKs remain valid
    $exColStmt = $pdo->prepare('SELECT id, name FROM product_colors WHERE product_id = ?');
    $exColStmt->execute([$productId]);
    $existingColors = [];
    foreach ($exColStmt->fetchAll() as $ec) {
        $existingColors[strtolower((string)$ec['name'])] = (int)$ec['id'];
    }

    $keptColorIds = [];
    $updCol = $pdo->prepare(
        'UPDATE product_colors SET name = ?, hex = ?, image_url = ?, is_unavailable = ?, sort_order = ? WHERE id = ?'
    );
    $insCol = $pdo->prepare(
        'INSERT INTO product_colors (product_id, name, hex, image_url, is_unavailable, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    foreach ($cleanColors as $idx => $c) {
        $key = strtolower($c['name']);
        if (isset($existingColors[$key])) {
            $cid = $existingColors[$key];
            $updCol->execute([$c['name'], $c['hex'], $c['image_url'], $c['is_unavailable'], $idx + 1, $cid]);
            $keptColorIds[] = $cid;
        } else {
            $insCol->execute([$productId, $c['name'], $c['hex'], $c['image_url'], $c['is_unavailable'], $idx + 1]);
            $keptColorIds[] = (int)$pdo->lastInsertId();
        }
    }
    if ($keptColorIds !== []) {
        $ph = implode(',', array_fill(0, count($keptColorIds), '?'));
        $delCols = $pdo->prepare("DELETE FROM product_colors WHERE product_id = ? AND id NOT IN ({$ph})");
        $delCols->execute(array_merge([$productId], $keptColorIds));
    }

    // Sync product_sizes
    $keptSizes = array_keys($cleanStock);
    $szPh      = implode(',', array_fill(0, count($keptSizes), '?'));
    $delSizes  = $pdo->prepare("DELETE FROM product_sizes WHERE product_id = ? AND size_label NOT IN ({$szPh})");
    $delSizes->execute(array_merge([$productId], $keptSizes));

    $upSize = $pdo->prepare(
        'INSERT INTO product_sizes (product_id, size_label, stock, sort_order)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE stock = VALUES(stock), sort_order = VALUES(sort_order)'
    );
    $sIdx = 1;
    foreach ($cleanStock as $szLabel => $qty) {
        $upSize->execute([$productId, $szLabel, $qty, $sIdx++]);
    }

    // Sync product_images
    $delImgs = $pdo->prepare('DELETE FROM product_images WHERE product_id = ?');
    $delImgs->execute([$productId]);
    $insImg = $pdo->prepare(
        'INSERT INTO product_images (product_id, image_url, is_main, sort_order) VALUES (?, ?, ?, ?)'
    );
    foreach ($cleanImages as $idx => $imgUrl) {
        $insImg->execute([$productId, $imgUrl, $idx === 0 ? 1 : 0, $idx + 1]);
    }

    // Sync weather suitability & waterproof tags
    $upWeather = $pdo->prepare(
        'INSERT INTO product_weather_tags (product_id, weather_suitability, is_waterproof)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           weather_suitability = VALUES(weather_suitability),
           is_waterproof = VALUES(is_waterproof)'
    );
    $upWeather->execute([$productId, $weatherSuit, $waterproof]);

    // Sync product_occasions & product_styles
    if ($occSlugsIn !== null) {
        $pdo->prepare('DELETE FROM product_occasions WHERE product_id = ?')->execute([$productId]);
        $insPo = $pdo->prepare('INSERT IGNORE INTO product_occasions (product_id, occasion_id) VALUES (?, ?)');
        foreach ($occSlugsIn as $sl) {
            $insPo->execute([$productId, $occIdMap[$sl]]);
        }
    } elseif ($id === 0) {
        $fallbackOcc = ['everyday' => 'casual-outing', 'work' => 'job-interview', 'party' => 'birthday-party'][$occasion] ?? 'casual-outing';
        if (isset($occIdMap[$fallbackOcc])) {
            $pdo->prepare('INSERT IGNORE INTO product_occasions (product_id, occasion_id) VALUES (?, ?)')->execute([$productId, $occIdMap[$fallbackOcc]]);
        }
    }
    if ($stySlugsIn !== null) {
        $pdo->prepare('DELETE FROM product_styles WHERE product_id = ?')->execute([$productId]);
        $insPs = $pdo->prepare('INSERT IGNORE INTO product_styles (product_id, style_id) VALUES (?, ?)');
        foreach ($stySlugsIn as $sl) {
            $insPs->execute([$productId, $styIdMap[$sl]]);
        }
    } elseif ($id === 0) {
        $fallbackSty = ['casual' => 'casual', 'formal' => 'formal', 'smart' => 'formal', 'street' => 'streetwear'][$style] ?? 'casual';
        if (isset($styIdMap[$fallbackSty])) {
            $pdo->prepare('INSERT IGNORE INTO product_styles (product_id, style_id) VALUES (?, ?)')->execute([$productId, $styIdMap[$fallbackSty]]);
        }
    }

    $pdo->commit();

    Response::json([
        'ok'      => true,
        'product' => Catalog::getProductById($pdo, $productId),
    ], $id > 0 ? 200 : 201);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not save product to the database.'], 500);
}
