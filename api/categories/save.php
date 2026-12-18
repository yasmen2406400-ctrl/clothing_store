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
    $wallpaper = trim((string)($body['wallpaper'] ?? ''));
    $sizeGroup = trim((string)($body['sizeGroup'] ?? 'tops'));

    if (mb_strlen($name) < 2 || mb_strlen($name) > 60) {
        Response::json(['ok' => false, 'field' => 'name', 'error' => 'Category name must be between 2 and 60 characters.'], 422);
    }

    $slug = Catalog::slugify($name);
    if ($slug === '' || strlen($slug) > 60) {
        Response::json(['ok' => false, 'field' => 'name', 'error' => 'Category name must include letters or numbers.'], 422);
    }

    if (!Catalog::isValidImageUrl($wallpaper)) {
        Response::json(['ok' => false, 'field' => 'wallpaper', 'error' => 'Enter a valid image URL starting with https://, http://, or assets/.'], 422);
    }

    $grpChk = $pdo->prepare('SELECT group_key FROM size_charts WHERE group_key = ? LIMIT 1');
    $grpChk->execute([$sizeGroup]);
    if (!$grpChk->fetch()) {
        Response::json(['ok' => false, 'field' => 'sizeGroup', 'error' => 'Please choose a valid size group.'], 422);
    }

    $dupStmt = $pdo->prepare(
        'SELECT id FROM categories WHERE (LOWER(name) = LOWER(?) OR LOWER(slug) = LOWER(?)) AND id <> ? LIMIT 1'
    );
    $dupStmt->execute([$name, $slug, $id]);
    if ($dupStmt->fetch()) {
        Response::json(['ok' => false, 'field' => 'name', 'error' => 'A category with this name already exists.'], 409);
    }

    $pdo->beginTransaction();

    if ($id > 0) {
        $chk = $pdo->prepare('SELECT id FROM categories WHERE id = ? LIMIT 1 FOR UPDATE');
        $chk->execute([$id]);
        if (!$chk->fetch()) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => 'Category not found.'], 404);
        }

        $upd = $pdo->prepare(
            'UPDATE categories
             SET name = ?, slug = ?, size_group = ?, wallpaper_url = ?
             WHERE id = ?'
        );
        $upd->execute([$name, $slug, $sizeGroup, $wallpaper, $id]);
        $catId = $id;
    } else {
        $maxOrder = (int)$pdo->query('SELECT COALESCE(MAX(sort_order), 0) FROM categories')->fetchColumn();
        $ins = $pdo->prepare(
            'INSERT INTO categories (name, slug, size_group, wallpaper_url, default_wallpaper_url, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([$name, $slug, $sizeGroup, $wallpaper, $wallpaper, $maxOrder + 1]);
        $catId = (int)$pdo->lastInsertId();
    }

    $pdo->commit();

    $categories = Catalog::listCategories($pdo);
    $saved      = null;
    foreach ($categories as $c) {
        if ($c['id'] === $catId) {
            $saved = $c;
            break;
        }
    }

    Response::json([
        'ok'         => true,
        'category'   => $saved,
        'categories' => $categories,
    ], $id > 0 ? 200 : 201);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not save category to the database.'], 500);
}
