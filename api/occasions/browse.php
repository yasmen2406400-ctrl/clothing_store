<?php
declare(strict_types=1);

require_once __DIR__ . '/../Core/bootstrap.php';

use Thread\Core\Database;
use Thread\Core\OccasionRepository;
use Thread\Core\OccasionService;
use Thread\Core\Response;

Response::requireMethod('GET');

try {
    $pdo     = Database::getConnection();
    $service = new OccasionService(new OccasionRepository($pdo));
    $res     = $service->browse($_GET);
    $status  = (int)($res['status'] ?? 200);
    unset($res['status']);
    Response::json($res, $status);
} catch (\Throwable $e) {
    Response::json(['ok' => false, 'error' => 'Could not load occasion and style catalog.'], 500);
}
