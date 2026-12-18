<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Catalog;
use Thread\Core\Database;
use Thread\Core\Response;

Response::requireMethod('GET', 'POST');

try {
    $pdo = Database::getConnection();

    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
        $wp = Catalog::categoryWallpapers($pdo);
        Response::json([
            'ok'         => true,
            'categories' => Catalog::listCategories($pdo),
            'wallpapers' => $wp['wallpapers'],
            'defaults'   => $wp['defaults'],
        ]);
    }

    Auth::requireAdmin($pdo);

    $body = Response::readJsonBody();
    $map  = is_array($body['wallpapers'] ?? null) ? $body['wallpapers'] : [];
    if ($map === []) {
        Response::json(['ok' => false, 'error' => 'No wallpapers provided.'], 422);
    }

    $pdo->beginTransaction();
    $upd = $pdo->prepare('UPDATE categories SET wallpaper_url = ? WHERE slug = ?');
    foreach ($map as $slug => $url) {
        $cleanSlug = strtolower(trim((string)$slug));
        $cleanUrl  = trim((string)$url);
        if (!Catalog::isValidImageUrl($cleanUrl)) {
            $pdo->rollBack();
            Response::json(['ok' => false, 'error' => "Invalid wallpaper URL for {$cleanSlug}."], 422);
        }
        $upd->execute([$cleanUrl, $cleanSlug]);
    }
    $pdo->commit();

    $wp = Catalog::categoryWallpapers($pdo);
    Response::json([
        'ok'         => true,
        'categories' => Catalog::listCategories($pdo),
        'wallpapers' => $wp['wallpapers'],
        'defaults'   => $wp['defaults'],
    ]);
} catch (\Throwable $e) {
    if (isset($pdo) && $pdo instanceof \PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    Response::json(['ok' => false, 'error' => 'Could not save category wallpapers.'], 500);
}
