<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Auth;
use Thread\Core\Catalog;
use Thread\Core\Database;
use Thread\Core\OccasionRepository;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo = Database::getConnection();
    $cfg = Response::config();
    $includeInactive = isset($_GET['all']) && $_GET['all'] === '1';
    if ($includeInactive) {
        Auth::requireAdmin($pdo);
    }
    $wp = Catalog::categoryWallpapers($pdo);
    $occRepo = new OccasionRepository($pdo);

    Response::json([
        'ok'                => true,
        'products'          => Catalog::listProducts($pdo, !$includeInactive),
        'categories'        => Catalog::listCategories($pdo),
        'occasions'         => $occRepo->listOccasions(),
        'styles'            => $occRepo->listStyles(),
        'sizeCharts'        => Catalog::sizeCharts($pdo),
        'wallpapers'        => $wp['wallpapers'],
        'defaultWallpapers' => $wp['defaults'],
        'currency'          => (string)($cfg['app']['currency'] ?? 'EGP'),
        'freeShip'          => (float)($cfg['app']['free_shipping'] ?? 1500.0),
        'shipFee'           => (float)($cfg['app']['shipping_fee'] ?? 60.0),
    ]);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Failed to load products from database.'], 500);
}
